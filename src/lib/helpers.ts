import type { FilterPreset, Post, Reel, StoryOverlaysLayout } from '../types/database';
import {
  getCapacitorPlugin,
  isNativeCapacitor,
  type CapacitorFilesystemPlugin,
  type CapacitorSharePlugin,
} from './notifications';

export const FILTER_PRESETS: { name: FilterPreset; className: string; previewBg: string }[] = [
  { name: 'Normal', className: 'filter-normal', previewBg: 'from-zinc-700 to-zinc-900' },
  { name: 'Warm', className: 'filter-warm', previewBg: 'from-orange-500/70 to-amber-900/70' },
  { name: 'Cool', className: 'filter-cool', previewBg: 'from-cyan-500/60 to-indigo-900/70' },
  { name: 'Vintage', className: 'filter-vintage', previewBg: 'from-amber-700/70 to-stone-900' },
  { name: 'Neon', className: 'filter-neon', previewBg: 'from-pink-500/80 via-purple-600/80 to-orange-500/80' },
  { name: 'Toxic Glitch', className: 'filter-toxic-glitch', previewBg: 'from-lime-400/80 via-emerald-700/80 to-fuchsia-600/80' },
  { name: 'B&W', className: 'filter-bw', previewBg: 'from-neutral-300 to-neutral-900' },
];

export function getFilterClass(filterName?: string | null): string {
  switch ((filterName || 'Normal').toLowerCase()) {
    case 'warm':
      return 'filter-warm';
    case 'cool':
      return 'filter-cool';
    case 'b&w':
    case 'bw':
    case 'black & white':
      return 'filter-bw';
    case 'vintage':
      return 'filter-vintage';
    case 'neon':
      return 'filter-neon';
    case 'toxic glitch':
    case 'toxic':
    case 'glitch':
      return 'filter-toxic-glitch';
    default:
      return 'filter-normal';
  }
}

export function getCanvasFilter(filterName?: string | null): string {
  switch ((filterName || 'Normal').toLowerCase()) {
    case 'warm':
      return 'saturate(1.22) sepia(0.18) brightness(1.04) contrast(1.04)';
    case 'cool':
      return 'saturate(0.92) hue-rotate(14deg) brightness(1.03) contrast(1.05)';
    case 'b&w':
    case 'bw':
    case 'black & white':
      return 'grayscale(1) contrast(1.15)';
    case 'vintage':
      return 'sepia(0.42) contrast(0.94) brightness(0.96) saturate(0.85)';
    case 'neon':
      return 'saturate(1.65) contrast(1.18) brightness(1.06) hue-rotate(-8deg)';
    case 'toxic glitch':
    case 'toxic':
    case 'glitch':
      return 'saturate(2.1) contrast(1.38) brightness(1.08) hue-rotate(72deg)';
    default:
      return 'none';
  }
}

export function safeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function safeMediaUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'blob:'
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function timeAgo(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks}w`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9._]{2,30})/g);
  if (!matches) return [];
  const unique = new Set(matches.map((m) => m.slice(1).toLowerCase()));
  return Array.from(unique);
}

export function shareContent(title: string, text: string, url?: string): Promise<boolean> {
  const targetUrl = safeMediaUrl(url) || window.location.href;
  if (typeof navigator !== 'undefined' && navigator.share) {
    return navigator
      .share({ title, text, url: targetUrl })
      .then(() => true)
      .catch(() => false);
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    return navigator.clipboard
      .writeText(`${text}\n${targetUrl}`)
      .then(() => true)
      .catch(() => false);
  }
  return Promise.resolve(false);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode video'));
    reader.readAsDataURL(blob);
  });
}

export type VideoShareResult =
  | { status: 'shared-file' }
  | { status: 'shared-link' }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string };

/**
 * Downloads the actual MP4 video as a Blob/File, saves it to Capacitor Directory.Cache
 * (`jovix_shared_reel.mp4`), resolves its native file URI via `Filesystem.getUri`, and shares
 * the actual video file via Capacitor `Share.share({ files: [uri.uri], title: 'Watch on Jovix' })`.
 * Falls back to `navigator.share` only when running in a web browser.
 */
export async function shareVideoFile(
  videoUrl: string,
  title = 'Watch on Jovix',
  text = '',
  fileName = 'jovix_shared_reel.mp4'
): Promise<VideoShareResult> {
  const safeUrl = safeMediaUrl(videoUrl);
  if (!safeUrl) {
    return { status: 'failed', message: 'Invalid video URL' };
  }

  const shareTitle = title.trim() || 'Watch on Jovix';
  const capShare = getCapacitorPlugin<CapacitorSharePlugin>('Share');
  const capFs = getCapacitorPlugin<CapacitorFilesystemPlugin>('Filesystem');
  const hasNativeShare = Boolean(
    capShare?.share && capFs?.writeFile && (isNativeCapacitor() || typeof capFs.getUri === 'function')
  );
  const hasWebShareFn = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // Fetch the actual .mp4 video file as a Blob
  let videoBlob: Blob | null = null;
  try {
    const response = await fetch(safeUrl, { mode: 'cors' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rawBlob = await response.blob();
    videoBlob =
      rawBlob.type && rawBlob.type.startsWith('video/')
        ? rawBlob
        : new Blob([rawBlob], { type: 'video/mp4' });
  } catch {
    videoBlob = null;
  }

  // 1. Native Android/iOS Capacitor Filesystem.writeFile -> Filesystem.getUri -> Share.share
  if (videoBlob && hasNativeShare && capFs?.writeFile && capShare?.share) {
    try {
      const base64Data = await blobToBase64(videoBlob);
      const written = await capFs.writeFile({
        path: fileName,
        data: base64Data,
        directory: 'CACHE',
        recursive: true,
      });

      let fileUri = written?.uri || '';
      if (typeof capFs.getUri === 'function') {
        try {
          const uriResult = await capFs.getUri({
            path: fileName,
            directory: 'CACHE',
          });
          if (uriResult?.uri) {
            fileUri = uriResult.uri;
          }
        } catch {
          // Keep written.uri if getUri fails on older plugin versions
        }
      }

      if (fileUri) {
        await capShare.share({
          files: [fileUri],
          title: shareTitle,
        });
        return { status: 'shared-file' };
      }
    } catch (err) {
      if (err instanceof Error && /cancel|abort/i.test(err.message)) {
        return { status: 'cancelled' };
      }
      // Fall through to web share fallback
    }
  }

  // 2. Web browser fallback via Web Share API (`navigator.share`)
  if (videoBlob && hasWebShareFn) {
    const videoFile = new File([videoBlob], fileName, { type: 'video/mp4' });
    const canShareFiles =
      typeof navigator.canShare === 'function'
        ? navigator.canShare({ files: [videoFile] })
        : false;
    if (canShareFiles) {
      try {
        await navigator.share({
          title: shareTitle,
          text,
          files: [videoFile],
        });
        return { status: 'shared-file' };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { status: 'cancelled' };
        }
        // Fall through to link share fallback
      }
    }
  }

  // 3. Desktop web browser fallback: link share / clipboard copy
  const ok = await shareContent(shareTitle, text, safeUrl);
  return ok
    ? { status: 'shared-link' }
    : { status: 'failed', message: 'Could not share video right now' };
}

export interface ParsedSharedVideoMessage {
  videoUrl: string;
  isReel: boolean;
  reelId?: string;
  postId?: string;
  creatorUsername: string | null;
  creatorAvatarUrl?: string | null;
  caption: string | null;
}

const VIDEO_URL_REGEX =
  /https?:\/\/[^\s<>"{}|\\^`[\]]+(?:\.(?:mp4|mov|webm|m4v)(?:\?[^\s<>"{}|\\^`[\]]*)?)/i;

/**
 * Detects shared Reel / Video Post URLs (including existing Supabase `.mp4` links)
 * inside a DM message and returns rich preview card metadata without exposing the raw URL.
 */
export function parseSharedVideoMessage(
  content: string,
  reels: Reel[] = [],
  posts: Post[] = []
): ParsedSharedVideoMessage | null {
  if (!content) return null;
  const match = content.match(VIDEO_URL_REGEX);
  if (!match) return null;

  const rawUrl = match[0].replace(/[.,;)]+$/, '');
  const videoUrl = safeMediaUrl(rawUrl);
  if (!videoUrl) return null;

  const normalizedUrl = videoUrl.split('?')[0].toLowerCase();
  const matchedReel = reels.find((r) => (r.video_url || '').split('?')[0].toLowerCase() === normalizedUrl);
  const matchedPost = posts.find(
    (p) => p.media_type === 'video' && (p.media_url || '').split('?')[0].toLowerCase() === normalizedUrl
  );

  // Remove the raw URL from text to inspect caption / creator handle
  const textWithoutUrl = content
    .replace(match[0], '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  // Try to detect creator @username from matched reel/post or message text
  let creatorUsername: string | null =
    matchedReel?.profile?.username || matchedPost?.profile?.username || null;
  if (!creatorUsername) {
    const joined = textWithoutUrl.join(' ');
    const mentionMatch = joined.match(/@([a-zA-Z0-9._]{2,30})/);
    if (mentionMatch) {
      creatorUsername = mentionMatch[1];
    }
  }

  const isBoilerplateLine = (line: string) =>
    /^shared a (reel|post|video)( by @[a-zA-Z0-9._]+)?$/i.test(line) ||
    /^watch @[a-zA-Z0-9._]+ on jovix$/i.test(line) ||
    /^check out @[a-zA-Z0-9._]+ on jovix$/i.test(line) ||
    /^check this out on jovix$/i.test(line);

  const customLines = textWithoutUrl.filter((line) => !isBoilerplateLine(line));
  const caption =
    customLines.join(' ').trim() ||
    matchedReel?.caption?.trim() ||
    matchedPost?.caption?.trim() ||
    null;

  const isReel =
    Boolean(matchedReel) ||
    /\/reels?\//i.test(videoUrl) ||
    (!matchedPost && /reel/i.test(textWithoutUrl.join(' ')));

  return {
    videoUrl,
    isReel,
    reelId: matchedReel?.id,
    postId: matchedPost?.id,
    creatorUsername,
    creatorAvatarUrl: matchedReel?.profile?.avatar_url || matchedPost?.profile?.avatar_url || null,
    caption,
  };
}

export function formatCount(n?: number): string {
  const value = n || 0;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(value);
}

export function formatError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'Something went wrong. Please try again.';
}

const STORY_LAYOUT_CACHE_KEY = 'jovix_story_layouts_v1';

export function saveStoryLayoutCache(key: string, layout: StoryOverlaysLayout): void {
  if (!key) return;
  try {
    const raw = localStorage.getItem(STORY_LAYOUT_CACHE_KEY);
    const map: Record<string, StoryOverlaysLayout> = raw ? JSON.parse(raw) : {};
    map[key] = layout;
    const keys = Object.keys(map);
    if (keys.length > 80) {
      delete map[keys[0]];
    }
    localStorage.setItem(STORY_LAYOUT_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function parseStoryOverlays(story: {
  id?: string | null;
  media_url?: string | null;
  overlays_json?: string | null;
}): StoryOverlaysLayout | null {
  if (story.overlays_json) {
    try {
      const parsed = JSON.parse(story.overlays_json);
      if (parsed && typeof parsed === 'object') return parsed as StoryOverlaysLayout;
    } catch {
      // Fall through to cache
    }
  }
  try {
    const raw = localStorage.getItem(STORY_LAYOUT_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, StoryOverlaysLayout>;
    if (story.id && map[story.id]) return map[story.id];
    if (story.media_url && map[story.media_url]) return map[story.media_url];
  } catch {
    // Ignore parse/storage errors
  }
  return null;
}

export function getStoryFontClass(fontStyle?: string | null): string {
  switch ((fontStyle || '').toLowerCase()) {
    case 'signature':
      return 'font-story-signature';
    case 'editor':
      return 'font-story-editor';
    case 'bubble':
      return 'font-story-bubble';
    case 'deco':
      return 'font-story-deco';
    case 'poster':
    default:
      return 'font-story-poster';
  }
}

