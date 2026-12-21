import { createClient, type User } from '@supabase/supabase-js';
import type { Profile } from '../types/database';

export const SUPABASE_URL = 'https://abpcsxyhmeqelkxlyhqi.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_tJ0fn2wxKOVO6GduQxWVKg_NSU7BuEw';
export const STORAGE_BUCKET = 'media';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

const ALLOWED_EXTENSIONS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif',
  'mp4', 'mov', 'webm', 'm4v',
  'mp3', 'm4a', 'wav', 'aac', 'ogg',
]);

export function sanitizeFilename(rawName: string): string {
  const parts = rawName.toLowerCase().split('.');
  const ext = parts.length > 1 ? parts.pop() || 'bin' : 'bin';
  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : 'bin';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${rand}.${safeExt}`;
}

export async function uploadMediaFile(
  file: File,
  folder: 'posts' | 'reels' | 'stories' | 'avatars' | 'audio',
  userId: string
): Promise<string> {
  const path = `${folder}/${userId}/${sanitizeFilename(file.name)}`;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) {
    throw new Error(error.message || 'Upload failed');
  }
  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

function buildDefaultUsername(user: User, addSuffix = false): string {
  const metaUsername =
    typeof user.user_metadata?.username === 'string' ? user.user_metadata.username : '';
  const emailPrefix = (user.email || '').split('@')[0] || '';
  const raw = (metaUsername || emailPrefix || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');
  const base = raw.length >= 3 ? raw.slice(0, 24) : `${raw || 'user'}${user.id.slice(0, 4)}`;
  return addSuffix ? `${base.slice(0, 22)}_${user.id.slice(0, 6)}` : base;
}

/**
 * Ensures the signed-in user has a row in `profiles`.
 * If missing, upserts a default row using auth.uid(), email prefix as username,
 * and metadata full_name. Retries once with a short uid suffix on username conflict.
 */
export async function ensureOwnProfile(user: User): Promise<Profile> {
  const { data: existing, error: fetchErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();
  if (fetchErr) {
    throw fetchErr;
  }
  if (existing) {
    return existing as Profile;
  }

  const emailPrefix = (user.email || '').split('@')[0] || 'User';
  const metaFullName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '';
  const fullName = metaFullName || emailPrefix;

  const tryUpsert = async (username: string) =>
    supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          username,
          full_name: fullName,
          is_private: false,
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

  let { data, error } = await tryUpsert(buildDefaultUsername(user, false));
  if (error && (error.code === '23505' || /username/i.test(error.message))) {
    const retry = await tryUpsert(buildDefaultUsername(user, true));
    data = retry.data;
    error = retry.error;
  }
  if (error) {
    throw error;
  }
  return data as Profile;
}

/**
 * Blocks targetUserId: inserts into `blocked_users` and removes any
 * existing `follows` and `close_friends` rows in both directions.
 */
export async function blockUserInDb(blockerId: string, blockedId: string): Promise<void> {
  if (!blockerId || !blockedId || blockerId === blockedId) return;
  const { error } = await supabase
    .from('blocked_users')
    .insert({ blocker_id: blockerId, blocked_id: blockedId });
  if (error && error.code !== '23505') {
    throw error;
  }

  // Clean up follows and close_friends in both directions (best-effort per direction)
  await Promise.allSettled([
    supabase
      .from('follows')
      .delete()
      .eq('follower_id', blockerId)
      .eq('following_id', blockedId),
    supabase
      .from('follows')
      .delete()
      .eq('follower_id', blockedId)
      .eq('following_id', blockerId),
    supabase
      .from('close_friends')
      .delete()
      .eq('user_id', blockerId)
      .eq('friend_id', blockedId),
    supabase
      .from('close_friends')
      .delete()
      .eq('user_id', blockedId)
      .eq('friend_id', blockerId),
  ]);
}

/**
 * Unblocks targetUserId by deleting the blocker -> blocked row in `blocked_users`.
 */
export async function unblockUserInDb(blockerId: string, blockedId: string): Promise<void> {
  if (!blockerId || !blockedId) return;
  const { error } = await supabase
    .from('blocked_users')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) {
    throw error;
  }
}

/**
 * Extracts the bucket-relative object path from a Supabase public URL for the `media` bucket.
 */
export function extractStoragePathFromUrl(publicUrl: string | null | undefined): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  const raw = publicUrl.slice(idx + marker.length).split('?')[0].split('#')[0];
  try {
    const decoded = decodeURIComponent(raw).replace(/^\/+/, '');
    if (!decoded || decoded.includes('..')) return null;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Best-effort deletion of a file inside the `media` Storage bucket.
 */
export async function deleteMediaFromStorage(publicUrl: string | null | undefined): Promise<void> {
  const path = extractStoragePathFromUrl(publicUrl);
  if (!path) return;
  try {
    await supabase.storage.from(STORAGE_BUCKET).remove([path]);
  } catch {
    // Non-fatal if already deleted or external URL
  }
}

export async function deleteOwnPost(postId: string, userId: string, mediaUrl?: string | null): Promise<void> {
  const { error } = await supabase
    .from('posts')
    .delete()
    .eq('id', postId)
    .eq('user_id', userId);
  if (error) throw error;
  await deleteMediaFromStorage(mediaUrl);
}

export async function deleteOwnReel(reelId: string, userId: string, videoUrl?: string | null): Promise<void> {
  const { error } = await supabase
    .from('reels')
    .delete()
    .eq('id', reelId)
    .eq('user_id', userId);
  if (error) throw error;
  await deleteMediaFromStorage(videoUrl);
}

export async function deleteOwnStory(
  storyId: string,
  userId: string,
  mediaUrl?: string | null,
  skipStorageDelete = false
): Promise<void> {
  const { error } = await supabase
    .from('stories')
    .delete()
    .eq('id', storyId)
    .eq('user_id', userId);
  if (error) throw error;
  if (!skipStorageDelete) {
    await deleteMediaFromStorage(mediaUrl);
  }
}
