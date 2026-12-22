import React, { useEffect, useRef, useState } from 'react';
import {
  Grid3X3,
  Film,
  Repeat2,
  UserSquare2,
  Bookmark,
  Lock,
  Globe,
  Plus,
  Menu,
  Music,
  Play,
  Pause,
  Link2,
  UserPlus,
  Star,
  Settings,
  LogOut,
  X,
  Loader2,
  Smartphone,
  Check,
  MessageSquare,
  Camera,
  MoreVertical,
  Ban,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase, uploadMediaFile, ensureOwnProfile } from '../lib/supabase';
import {
  getFilterClass,
  safeExternalUrl,
  safeMediaUrl,
  formatCount,
  formatError,
  shareContent,
} from '../lib/helpers';
import type {
  CloseFriendRow,
  FollowRow,
  HighlightRow,
  NoteRow,
  Post,
  Profile,
  Reel,
  RepostRow,
  SavedItemRow,
  Story,
} from '../types/database';
import { Avatar, EmptyState } from './JovixPrimitives';
import { SettingsAndActivityView } from './SettingsAndActivityView';

interface ProfileViewProps {
  profileId: string;
  currentUserId: string;
  sessionUser: User | null;
  followsMap: Map<string, FollowRow['status']>;
  blockedByMeIds: Set<string>;
  blockedMeIds: Set<string>;
  onBlockUser: (targetUserId: string) => Promise<void>;
  onUnblockUser: (targetUserId: string) => Promise<void>;
  onToggleFollow: (targetUserId: string, targetIsPrivate: boolean) => void;
  onOpenMessage: (peerId: string) => void;
  onOpenCreate: (mode: 'post' | 'reel' | 'story') => void;
  onOpenPostModal: (post: Post) => void;
  onOpenReels: () => void;
  onOpenNotifications: () => void;
  onOpenHighlight: (profile: Profile, stories: Story[]) => void;
  activeStories?: Story[];
  onOpenProfile: (userId: string) => void;
  onProfileUpdated: (updated: Profile) => void;
  onSignOut: () => void;
  onOpenAndroidHub: () => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

export function ProfileView({
  profileId,
  currentUserId,
  sessionUser,
  followsMap,
  blockedByMeIds,
  blockedMeIds,
  onBlockUser,
  onUnblockUser,
  onToggleFollow,
  onOpenMessage,
  onOpenCreate,
  onOpenPostModal,
  onOpenReels,
  onOpenNotifications,
  onOpenHighlight,
  activeStories: activeStoriesProp,
  onOpenProfile,
  onProfileUpdated,
  onSignOut,
  onOpenAndroidHub,
  onToast,
}: ProfileViewProps) {
  const isOwn = profileId === currentUserId;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [reels, setReels] = useState<Reel[]>([]);
  const [repostPosts, setRepostPosts] = useState<Post[]>([]);
  const [repostReels, setRepostReels] = useState<Reel[]>([]);
  const [taggedPosts, setTaggedPosts] = useState<Post[]>([]);
  const [taggedStories, setTaggedStories] = useState<Story[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [savedReels, setSavedReels] = useState<Reel[]>([]);
  const [userStories, setUserStories] = useState<Story[]>([]);
  const [highlights, setHighlights] = useState<HighlightRow[]>([]);
  const [activeNote, setActiveNote] = useState<NoteRow | null>(null);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);

  const [tab, setTab] = useState<'posts' | 'reels' | 'reposts' | 'tagged'>('posts');
  const [loading, setLoading] = useState(true);

  // Audio player for profile song
  const [songPlaying, setSongPlaying] = useState(false);
  const songAudioRef = useRef<HTMLAudioElement | null>(null);

  // Sheets / Modals
  const [menuOpen, setMenuOpen] = useState(false);
  const [otherMenuOpen, setOtherMenuOpen] = useState(false);
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [closeFriendsOpen, setCloseFriendsOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [songOpen, setSongOpen] = useState(false);
  const [highlightOpen, setHighlightOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  // Supporting modal state
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [closeFriendIds, setCloseFriendIds] = useState<Set<string>>(new Set());
  const [noteDraft, setNoteDraft] = useState('');
  const [noteMusicDraft, setNoteMusicDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [songTitleDraft, setSongTitleDraft] = useState('');
  const [songFileDraft, setSongFileDraft] = useState<File | null>(null);
  const [savingSong, setSavingSong] = useState(false);

  const [hlTitle, setHlTitle] = useState('');
  const [hlSelectedIds, setHlSelectedIds] = useState<string[]>([]);
  const [savingHl, setSavingHl] = useState(false);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [editPrivate, setEditPrivate] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadProfileData = async () => {
    setLoading(true);
    try {
      const nowIso = new Date().toISOString();
      const [profRes, postsRes, reelsRes, followersRes, followingRes, noteRes, storiesRes] =
        await Promise.all([
          supabase.from('profiles').select('*').eq('id', profileId).maybeSingle(),
          supabase
            .from('posts')
            .select('*')
            .eq('user_id', profileId)
            .order('created_at', { ascending: false }),
          supabase
            .from('reels')
            .select('*')
            .eq('user_id', profileId)
            .order('created_at', { ascending: false }),
          supabase
            .from('follows')
            .select('*', { count: 'exact', head: true })
            .eq('following_id', profileId)
            .eq('status', 'accepted'),
          supabase
            .from('follows')
            .select('*', { count: 'exact', head: true })
            .eq('follower_id', profileId)
            .eq('status', 'accepted'),
          supabase
            .from('notes')
            .select('*')
            .eq('user_id', profileId)
            .gt('expires_at', nowIso)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from('stories')
            .select('*')
            .eq('user_id', profileId)
            .order('created_at', { ascending: false })
            .limit(40),
        ]);

      if (profRes.error) throw profRes.error;
      let p = profRes.data as Profile | null;
      if (!p && isOwn && sessionUser) {
        p = await ensureOwnProfile(sessionUser);
        onProfileUpdated(p);
      }
      if (!p) {
        setProfile(null);
        return;
      }

      setProfile(p);
      setPosts(((postsRes.data || []) as Post[]).map((item) => ({ ...item, profile: p! })));
      setReels(((reelsRes.data || []) as Reel[]).map((item) => ({ ...item, profile: p! })));
      setFollowersCount(followersRes.count || 0);
      setFollowingCount(followingRes.count || 0);
      setActiveNote((noteRes.data as NoteRow) || null);
      setUserStories(((storiesRes.data || []) as Story[]).map((s) => ({ ...s, profile: p! })));

      // Highlights (safe if table not yet created)
      const hlRes = await supabase
        .from('highlights')
        .select('*')
        .eq('user_id', profileId)
        .order('created_at', { ascending: false });
      setHighlights(hlRes.error ? [] : ((hlRes.data || []) as HighlightRow[]));

      // Reposts (safe if table not yet created)
      const rpRes = await supabase
        .from('reposts')
        .select('*')
        .eq('user_id', profileId)
        .order('created_at', { ascending: false });
      if (!rpRes.error && rpRes.data) {
        const rpRows = rpRes.data as RepostRow[];
        const rpPostIds = rpRows.map((r) => r.post_id).filter(Boolean) as string[];
        const rpReelIds = rpRows.map((r) => r.reel_id).filter(Boolean) as string[];
        const [rpp, rpr] = await Promise.all([
          rpPostIds.length > 0
            ? supabase.from('posts').select('*').in('id', rpPostIds)
            : Promise.resolve({ data: [] }),
          rpReelIds.length > 0
            ? supabase.from('reels').select('*').in('id', rpReelIds)
            : Promise.resolve({ data: [] }),
        ]);
        setRepostPosts((rpp.data || []) as Post[]);
        setRepostReels((rpr.data || []) as Reel[]);
      } else {
        setRepostPosts([]);
        setRepostReels([]);
      }

      // Tagged posts & stories where @username is in `mentions`
      const uname = p.username;
      const [tagPostsRes, tagStoriesRes] = await Promise.all([
        supabase.from('posts').select('*').contains('mentions', [uname]).order('created_at', { ascending: false }),
        supabase.from('stories').select('*').contains('mentions', [uname]).order('created_at', { ascending: false }),
      ]);
      setTaggedPosts(tagPostsRes.error ? [] : ((tagPostsRes.data || []) as Post[]));
      setTaggedStories(tagStoriesRes.error ? [] : ((tagStoriesRes.data || []) as Story[]));

      if (isOwn) {
        const [savedRes, cfRes, profsRes] = await Promise.all([
          supabase
            .from('saved_items')
            .select('*')
            .eq('user_id', currentUserId)
            .order('created_at', { ascending: false }),
          supabase.from('close_friends').select('*').eq('user_id', currentUserId),
          supabase.from('profiles').select('*').neq('id', currentUserId).limit(50),
        ]);

        const rows = (savedRes.data || []) as SavedItemRow[];
        const postIds = rows.map((r) => r.post_id).filter(Boolean) as string[];
        const reelIds = rows.map((r) => r.reel_id).filter(Boolean) as string[];
        const [sp, sr] = await Promise.all([
          postIds.length > 0
            ? supabase.from('posts').select('*').in('id', postIds)
            : Promise.resolve({ data: [] }),
          reelIds.length > 0
            ? supabase.from('reels').select('*').in('id', reelIds)
            : Promise.resolve({ data: [] }),
        ]);
        setSavedPosts((sp.data || []) as Post[]);
        setSavedReels((sr.data || []) as Reel[]);
        setCloseFriendIds(
          new Set(
            cfRes.error ? [] : ((cfRes.data || []) as CloseFriendRow[]).map((c) => c.friend_id)
          )
        );
        setAllProfiles((profsRes.data || []) as Profile[]);
      }
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTab('posts');
    setSongPlaying(false);
    loadProfileData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId, isOwn]);

  const toggleProfileSong = () => {
    const src = safeMediaUrl(profile?.profile_song_url);
    if (!src) {
      if (isOwn) setSongOpen(true);
      else onToast(profile?.profile_song_name ? `Song: ${profile.profile_song_name}` : 'No audio preview attached');
      return;
    }
    const audio = songAudioRef.current;
    if (!audio) return;
    if (songPlaying) {
      audio.pause();
      setSongPlaying(false);
    } else {
      audio.play().catch(() => {});
      setSongPlaying(true);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadMediaFile(file, 'avatars', currentUserId);
      const { error } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', currentUserId);
      if (error) throw error;
      const updated = { ...profile, avatar_url: publicUrl };
      setProfile(updated);
      onProfileUpdated(updated);
      onToast('Profile photo updated');
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = noteDraft.trim();
    if (!content) return;
    setSavingNote(true);
    try {
      await supabase.from('notes').delete().eq('user_id', currentUserId);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('notes')
        .insert({
          user_id: currentUserId,
          content,
          music_name: noteMusicDraft.trim() || null,
          expires_at: expiresAt,
        })
        .select('*')
        .single();
      if (error) throw error;
      setActiveNote(data as NoteRow);
      setNoteOpen(false);
      setNoteDraft('');
      setNoteMusicDraft('');
      onToast('Note shared');
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleSaveSong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !songTitleDraft.trim()) return;
    setSavingSong(true);
    try {
      let songUrl = profile.profile_song_url || null;
      if (songFileDraft) {
        songUrl = await uploadMediaFile(songFileDraft, 'audio', currentUserId);
      }
      const { error } = await supabase
        .from('profiles')
        .update({
          profile_song_name: songTitleDraft.trim(),
          profile_song_url: songUrl,
        })
        .eq('id', currentUserId);
      if (error) throw error;
      const updated = {
        ...profile,
        profile_song_name: songTitleDraft.trim(),
        profile_song_url: songUrl,
      };
      setProfile(updated);
      onProfileUpdated(updated);
      setSongFileDraft(null);
      setSongOpen(false);
      onToast('Profile song updated');
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setSavingSong(false);
    }
  };

  const toggleCloseFriend = async (friendId: string) => {
    const isAdded = closeFriendIds.has(friendId);
    try {
      if (isAdded) {
        const { error } = await supabase
          .from('close_friends')
          .delete()
          .eq('user_id', currentUserId)
          .eq('friend_id', friendId);
        if (error) throw error;
        setCloseFriendIds((prev) => {
          const next = new Set(prev);
          next.delete(friendId);
          return next;
        });
      } else {
        const { error } = await supabase.from('close_friends').insert({
          user_id: currentUserId,
          friend_id: friendId,
        });
        if (error) throw error;
        setCloseFriendIds((prev) => new Set(prev).add(friendId));
      }
    } catch (err) {
      onToast(formatError(err), 'error');
    }
  };

  const handleCreateHighlight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hlTitle.trim() || hlSelectedIds.length === 0) {
      onToast('Add a title and select at least one story', 'error');
      return;
    }
    setSavingHl(true);
    try {
      const firstStory = userStories.find((s) => s.id === hlSelectedIds[0]);
      const { data, error } = await supabase
        .from('highlights')
        .insert({
          user_id: currentUserId,
          title: hlTitle.trim(),
          cover_url: firstStory?.media_url || profile?.avatar_url || null,
          story_ids: hlSelectedIds,
        })
        .select('*')
        .single();
      if (error) throw error;
      setHighlights((prev) => [data as HighlightRow, ...prev]);
      setHlTitle('');
      setHlSelectedIds([]);
      setHighlightOpen(false);
      onToast('Highlight created');
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setSavingHl(false);
    }
  };

  const openEditModal = () => {
    if (!profile) return;
    setEditFullName(profile.full_name || '');
    setEditUsername(profile.username || '');
    setEditBio(profile.bio || '');
    setEditWebsite(profile.website_url || '');
    setEditPrivate(Boolean(profile.is_private));
    setEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const cleanUsername = editUsername.trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
    if (cleanUsername.length < 3) {
      onToast('Username must be at least 3 characters', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const cleanWebsite = editWebsite.trim() || null;
      const payload: Record<string, unknown> = {
        full_name: editFullName.trim() || null,
        username: cleanUsername,
        bio: editBio.trim() || null,
        website_url: cleanWebsite,
        is_private: editPrivate,
      };
      let { error } = await supabase.from('profiles').update(payload).eq('id', currentUserId);
      if (error && /website_url/i.test(error.message)) {
        const { website_url: _w, ...legacy } = payload;
        const retry = await supabase.from('profiles').update(legacy).eq('id', currentUserId);
        error = retry.error;
      }
      if (error) throw error;
      const updated: Profile = {
        ...profile,
        full_name: editFullName.trim() || null,
        username: cleanUsername,
        bio: editBio.trim() || null,
        website_url: cleanWebsite,
        is_private: editPrivate,
      };
      setProfile(updated);
      onProfileUpdated(updated);
      setEditing(false);
      onToast('Profile saved');
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const togglePrivacyQuick = async () => {
    if (!profile || !isOwn) return;
    const nextVal = !profile.is_private;
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_private: nextVal })
        .eq('id', currentUserId);
      if (error) throw error;
      const updated = { ...profile, is_private: nextVal };
      setProfile(updated);
      onProfileUpdated(updated);
      onToast(nextVal ? 'Account set to private' : 'Account set to public');
    } catch (err) {
      onToast(formatError(err), 'error');
    }
  };

  const handleShareProfile = async () => {
    if (!profile) return;
    const url = `${window.location.origin}/@${profile.username}`;
    const ok = await shareContent(`${profile.username} on Jovix`, `Follow @${profile.username} on Jovix`, url);
    onToast(ok ? 'Profile link copied' : 'Could not share profile', ok ? 'info' : 'error');
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-6 h-6 animate-spin text-[#9494A3]" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <EmptyState
          icon={<Lock className="w-6 h-6" />}
          title="Profile unavailable"
          description="This account may have been removed or is unavailable."
        />
      </div>
    );
  }

  const isBlockedByMe = !isOwn && blockedByMeIds.has(profile.id);
  const isBlockedMe = !isOwn && blockedMeIds.has(profile.id);

  if (isBlockedMe) {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <EmptyState
          icon={<Ban className="w-6 h-6" />}
          title="User not available"
          description="You can't view this profile or interact with this account."
        />
      </div>
    );
  }

  const followStatus = followsMap.get(profile.id);
  const canViewContent = !isBlockedByMe && (isOwn || !profile.is_private || followStatus === 'accepted');
  const safeWebsite = safeExternalUrl(profile.website_url);
  const songSrc = safeMediaUrl(profile.profile_song_url);

  const nowMs = Date.now();
  const activeProfileStories: Story[] = isBlockedByMe
    ? []
    : activeStoriesProp !== undefined
    ? activeStoriesProp
    : userStories
        .filter(
          (s) =>
            new Date(s.expires_at).getTime() > nowMs &&
            (isOwn || s.audience !== 'close_friends')
        )
        .sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
  const hasActiveStory = activeProfileStories.length > 0;

  const handleConfirmBlock = async () => {
    setBlocking(true);
    try {
      await onBlockUser(profile.id);
      setBlockConfirmOpen(false);
      setOtherMenuOpen(false);
      loadProfileData();
    } finally {
      setBlocking(false);
    }
  };

  const openHighlightStories = (hl: HighlightRow) => {
    const matched = userStories.filter((s) => hl.story_ids.includes(s.id));
    if (matched.length === 0) {
      onToast('No stories inside this highlight yet');
      return;
    }
    onOpenHighlight(profile, matched);
  };

  return (
    <div className="max-w-3xl mx-auto pb-24 lg:pb-12">
      {songSrc && <audio ref={songAudioRef} src={songSrc} loop onEnded={() => setSongPlaying(false)} />}

      {/* Modern Instagram Profile Top Bar */}
      <div className="sticky top-0 lg:static z-20 h-14 px-4 bg-[#050507]/95 backdrop-blur-md border-b border-[#1A1A23] flex items-center justify-between">
        <div className="w-10 flex items-center">
          {isOwn && (
            <button
              type="button"
              onClick={() => onOpenCreate('post')}
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer"
              aria-label="Create"
            >
              <Plus className="w-6 h-6" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          {profile.is_private && <Lock className="w-3.5 h-3.5 text-[#F5F5F7] shrink-0" />}
          <h1 className="text-base font-bold text-[#F5F5F7] truncate">@{profile.username}</h1>
        </div>

        <div className="w-10 flex items-center justify-end relative">
          {isOwn ? (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer"
              aria-label="Profile menu"
            >
              <Menu className="w-6 h-6" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setOtherMenuOpen((v) => !v)}
                className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer"
                aria-label="User options"
              >
                <MoreVertical className="w-5 h-5" />
              </button>
              {otherMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setOtherMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-11 z-30 w-44 bg-[#14141B] border border-[#2C2C38] rounded-xl shadow-2xl overflow-hidden py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOtherMenuOpen(false);
                        handleShareProfile();
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-[#F5F5F7] hover:bg-[#1F1F2B] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Link2 className="w-4 h-4 text-[#9494A3]" />
                      <span>Share profile</span>
                    </button>
                    {isBlockedByMe ? (
                      <button
                        type="button"
                        onClick={async () => {
                          setOtherMenuOpen(false);
                          await onUnblockUser(profile.id);
                          loadProfileData();
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-[#F5F5F7] hover:bg-[#1F1F2B] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Ban className="w-4 h-4 text-[#9494A3]" />
                        <span>Unblock</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setOtherMenuOpen(false);
                          setBlockConfirmOpen(true);
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-sm font-semibold text-[#EF4444] hover:bg-[#2B1217] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Ban className="w-4 h-4" />
                        <span>Block</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <div className="px-4 pt-5">
        {/* Header: Avatar with Floating Note Bubble + Right Name & Horizontal Counts */}
        <div className="flex items-center gap-5">
          <div className="relative pt-5 shrink-0">
            {/* Floating Note speech bubble */}
            {(isOwn || activeNote) && (
              <button
                type="button"
                onClick={() => {
                  if (!isOwn) return;
                  setNoteDraft(activeNote?.content || '');
                  setNoteMusicDraft(activeNote?.music_name || '');
                  setNoteOpen(true);
                }}
                className={`absolute -top-1 left-1/2 -translate-x-1/2 max-w-[116px] px-2.5 py-1 rounded-2xl bg-[#1E1E28] border border-[#2F2F3E] text-[10px] text-[#E4E4EC] leading-tight text-center shadow-lg whitespace-nowrap truncate z-10 ${
                  isOwn ? 'cursor-pointer hover:border-[#EC4899]/60' : 'cursor-default'
                }`}
              >
                {activeNote ? activeNote.content : 'Try sharing a song...'}
              </button>
            )}

            {hasActiveStory ? (
              <button
                type="button"
                onClick={() => onOpenHighlight(profile, activeProfileStories)}
                className="block rounded-full cursor-pointer transition-transform hover:scale-[1.03] focus:outline-none"
                aria-label={`View ${isOwn ? 'your' : `@${profile.username}'s`} active story`}
                title="View active story"
              >
                <Avatar src={profile.avatar_url} username={profile.username} size={86} ring />
              </button>
            ) : isOwn ? (
              <label
                title="Update profile photo"
                className="block rounded-full border-2 border-[#282834] p-[2px] cursor-pointer hover:border-[#EC4899]/60 transition-colors"
              >
                <Avatar src={profile.avatar_url} username={profile.username} size={82} />
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="sr-only" />
              </label>
            ) : (
              <div className="rounded-full border-2 border-[#282834] p-[2px]">
                <Avatar src={profile.avatar_url} username={profile.username} size={82} />
              </div>
            )}

            {isOwn && (
              <label
                title="Update profile photo"
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full jovix-gradient border-2 border-[#050507] flex items-center justify-center text-white cursor-pointer hover:scale-105 transition-transform"
              >
                {uploadingAvatar ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4 stroke-[2.8]" />
                )}
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="sr-only" />
              </label>
            )}
          </div>

          <div className="flex-1 min-w-0 pt-4">
            <p className="text-sm font-bold text-[#F5F5F7] truncate mb-3">
              {profile.full_name || profile.username}
            </p>
            <div className="flex items-center justify-between max-w-[260px] tabular-nums">
              <div className="text-center">
                <p className="text-base font-bold text-[#F5F5F7] leading-tight">
                  {formatCount(posts.length + reels.length)}
                </p>
                <p className="text-xs text-[#9494A3]">posts</p>
              </div>
              <div className="text-center">
                <p className="text-base font-bold text-[#F5F5F7] leading-tight">
                  {formatCount(followersCount)}
                </p>
                <p className="text-xs text-[#9494A3]">followers</p>
              </div>
              <div className="text-center">
                <p className="text-base font-bold text-[#F5F5F7] leading-tight">
                  {formatCount(followingCount)}
                </p>
                <p className="text-xs text-[#9494A3]">following</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bio, Website URL & Profile Song Pill */}
        <div className="mt-4 space-y-2">
          {profile.bio && (
            <p className="text-sm text-[#E4E4EC] leading-relaxed whitespace-pre-line">
              {profile.bio}
            </p>
          )}

          {safeWebsite && (
            <a
              href={safeWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8] hover:underline break-all"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>{profile.website_url}</span>
            </a>
          )}

          {/* Profile Song Pill */}
          {(profile.profile_song_name || isOwn) && (
            <div className="flex items-center gap-2 pt-0.5">
              {profile.profile_song_name ? (
                <button
                  type="button"
                  onClick={toggleProfileSong}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#18181F] border border-[#2C2C38] hover:border-[#EC4899]/50 text-xs text-[#F5F5F7] cursor-pointer"
                >
                  <span className="w-5 h-5 rounded-full jovix-gradient flex items-center justify-center text-white shrink-0">
                    {songPlaying ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5 ml-0.5" />}
                  </span>
                  <Music className="w-3.5 h-3.5 text-[#EC4899] shrink-0" />
                  <span className="font-medium truncate max-w-[180px]">{profile.profile_song_name}</span>
                </button>
              ) : null}
              {isOwn && (
                <button
                  type="button"
                  onClick={() => {
                    setSongTitleDraft(profile.profile_song_name || '');
                    setSongOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#14141B] border border-[#262632] text-xs font-medium text-[#C2C2CE] hover:text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{profile.profile_song_name ? 'Edit' : 'Add song'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Action Buttons Row */}
        <div className="flex items-center gap-2 mt-4">
          {isOwn ? (
            <>
              <button
                type="button"
                onClick={openEditModal}
                className="flex-1 h-9 rounded-xl bg-[#18181F] hover:bg-[#22222C] border border-[#282834] text-xs font-semibold text-[#F5F5F7] cursor-pointer"
              >
                Edit profile
              </button>
              <button
                type="button"
                onClick={handleShareProfile}
                className="flex-1 h-9 rounded-xl bg-[#18181F] hover:bg-[#22222C] border border-[#282834] text-xs font-semibold text-[#F5F5F7] cursor-pointer"
              >
                Share profile
              </button>
              <button
                type="button"
                onClick={() => setDiscoverOpen(true)}
                className="w-9 h-9 rounded-xl bg-[#18181F] hover:bg-[#22222C] border border-[#282834] text-[#F5F5F7] flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Discover people"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </>
          ) : isBlockedByMe ? (
            <button
              type="button"
              onClick={async () => {
                await onUnblockUser(profile.id);
                loadProfileData();
              }}
              className="flex-1 h-9 rounded-xl bg-[#1F1F29] hover:bg-[#2A2A38] border border-[#343442] text-xs font-semibold text-[#F5F5F7] cursor-pointer transition-colors"
            >
              Unblock
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onToggleFollow(profile.id, Boolean(profile.is_private))}
                className={`flex-1 h-9 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                  followStatus
                    ? 'bg-[#18181F] border border-[#2C2C38] text-[#F5F5F7]'
                    : 'jovix-gradient text-white'
                }`}
              >
                {followStatus === 'accepted'
                  ? 'Following'
                  : followStatus === 'pending'
                  ? 'Requested'
                  : 'Follow'}
              </button>
              <button
                type="button"
                onClick={() => onOpenMessage(profile.id)}
                className="flex-1 h-9 rounded-xl bg-[#18181F] border border-[#282834] text-xs font-semibold text-[#F5F5F7] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Message</span>
              </button>
              <button
                type="button"
                onClick={handleShareProfile}
                className="w-9 h-9 rounded-xl bg-[#18181F] border border-[#282834] text-[#F5F5F7] flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Share profile"
              >
                <Link2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Story Highlights Row */}
        {canViewContent && (
          <div className="mt-6 flex items-start gap-4 overflow-x-auto no-scrollbar pb-2">
            {isOwn && (
              <button
                type="button"
                onClick={() => setHighlightOpen(true)}
                className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 cursor-pointer"
              >
                <div className="w-[62px] h-[62px] rounded-full border border-[#343442] bg-[#0F0F13] flex items-center justify-center text-[#F5F5F7] hover:border-[#EC4899] transition-colors">
                  <Plus className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-medium text-[#C2C2CE]">New</span>
              </button>
            )}

            {highlights.map((hl) => {
              const cover = safeMediaUrl(hl.cover_url);
              return (
                <button
                  key={hl.id}
                  type="button"
                  onClick={() => openHighlightStories(hl)}
                  className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 cursor-pointer"
                >
                  <div className="w-[62px] h-[62px] rounded-full border border-[#343442] p-[2px] bg-[#0F0F13] overflow-hidden">
                    {cover ? (
                      <img
                        src={cover}
                        alt={hl.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-[#1C1C26] flex items-center justify-center text-xs font-bold text-white">
                        {hl.title.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-[#E4E4EC] truncate w-full text-center">
                    {hl.title}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 4-Tab Content Grid */}
      {!canViewContent ? (
        <div className="px-4 mt-4">
          {isBlockedByMe ? (
            <EmptyState
              icon={<Ban className="w-6 h-6" />}
              title={`You blocked @${profile.username}`}
              description="Unblock this account to see their posts, reels, stories, and message them again."
              ctaLabel="Unblock"
              onCta={async () => {
                await onUnblockUser(profile.id);
                loadProfileData();
              }}
            />
          ) : (
            <EmptyState
              icon={<Lock className="w-6 h-6" />}
              title="This account is private"
              description="Follow this account to view their posts, reels, reposts, and tagged content."
            />
          )}
        </div>
      ) : (
        <div className="mt-3">
          <div className="grid grid-cols-4 border-t border-[#1D1D26]">
            {([
              { id: 'posts', icon: Grid3X3, label: 'Posts' },
              { id: 'reels', icon: Film, label: 'Reels' },
              { id: 'reposts', icon: Repeat2, label: 'Reposts' },
              { id: 'tagged', icon: UserSquare2, label: 'Tagged' },
            ] as const).map(({ id, icon: Icon, label }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  aria-label={label}
                  className={`h-12 flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
                    active ? 'border-[#F5F5F7] text-[#F5F5F7]' : 'border-transparent text-[#6E6E7F] hover:text-[#C2C2CE]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </button>
              );
            })}
          </div>

          <div className="pt-1 px-0.5 sm:px-2">
            {tab === 'posts' && (
              posts.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={<Camera className="w-6 h-6" />}
                    title="Share photos"
                    description={isOwn ? 'When you share photos or videos, they appear on your profile.' : 'No posts yet.'}
                    ctaLabel={isOwn ? 'Create first post' : undefined}
                    onCta={isOwn ? () => onOpenCreate('post') : undefined}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
                  {posts.map((p) => {
                    const src = safeMediaUrl(p.media_url);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onOpenPostModal(p)}
                        className="relative aspect-square bg-[#0F0F13] overflow-hidden cursor-pointer group"
                      >
                        {src && p.media_type === 'video' ? (
                          <video src={src} muted playsInline className={`w-full h-full object-cover ${getFilterClass(p.filter_name)}`} />
                        ) : src ? (
                          <img
                            src={src}
                            alt={p.caption || 'Post'}
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${getFilterClass(p.filter_name)}`}
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )
            )}

            {tab === 'reels' && (
              reels.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={<Film className="w-6 h-6" />}
                    title="No reels yet"
                    description={isOwn ? 'Create a vertical video reel with audio.' : 'No reels published yet.'}
                    ctaLabel={isOwn ? 'Create reel' : undefined}
                    onCta={isOwn ? () => onOpenCreate('reel') : undefined}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
                  {reels.map((r) => {
                    const src = safeMediaUrl(r.video_url);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={onOpenReels}
                        className="relative aspect-[3/4] bg-[#0F0F13] overflow-hidden cursor-pointer"
                      >
                        {src && (
                          <video src={src} muted playsInline className={`w-full h-full object-cover ${getFilterClass(r.filter_name)}`} />
                        )}
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 flex items-center justify-center text-white">
                          <Film className="w-3 h-3" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )
            )}

            {tab === 'reposts' && (
              repostPosts.length === 0 && repostReels.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={<Repeat2 className="w-6 h-6" />}
                    title="No reposts yet"
                    description="Posts and reels reposted from the reposts table will appear here."
                  />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
                  {repostPosts.map((p) => {
                    const src = safeMediaUrl(p.media_url);
                    return (
                      <button
                        key={`rp-${p.id}`}
                        type="button"
                        onClick={() => onOpenPostModal(p)}
                        className="relative aspect-square bg-[#0F0F13] overflow-hidden cursor-pointer"
                      >
                        {src && (
                          <img src={src} alt={p.caption || 'Repost'} referrerPolicy="no-referrer" className={`w-full h-full object-cover ${getFilterClass(p.filter_name)}`} />
                        )}
                      </button>
                    );
                  })}
                  {repostReels.map((r) => {
                    const src = safeMediaUrl(r.video_url);
                    return (
                      <button
                        key={`rr-${r.id}`}
                        type="button"
                        onClick={onOpenReels}
                        className="relative aspect-square bg-[#0F0F13] overflow-hidden cursor-pointer"
                      >
                        {src && <video src={src} muted playsInline className="w-full h-full object-cover" />}
                        <Repeat2 className="absolute top-2 right-2 w-4 h-4 text-white drop-shadow" />
                      </button>
                    );
                  })}
                </div>
              )
            )}

            {tab === 'tagged' && (
              taggedPosts.length === 0 && taggedStories.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={<UserSquare2 className="w-6 h-6" />}
                    title="No tagged posts"
                    description={`Posts and stories mentioning @${profile.username} will appear here.`}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
                  {taggedPosts.map((p) => {
                    const src = safeMediaUrl(p.media_url);
                    return (
                      <button
                        key={`tp-${p.id}`}
                        type="button"
                        onClick={() => onOpenPostModal(p)}
                        className="relative aspect-square bg-[#0F0F13] overflow-hidden cursor-pointer"
                      >
                        {src && (
                          <img src={src} alt={p.caption || 'Tagged'} referrerPolicy="no-referrer" className={`w-full h-full object-cover ${getFilterClass(p.filter_name)}`} />
                        )}
                      </button>
                    );
                  })}
                  {taggedStories.map((s) => {
                    const src = safeMediaUrl(s.media_url);
                    return (
                      <button
                        key={`ts-${s.id}`}
                        type="button"
                        onClick={() => onOpenHighlight(profile, [s])}
                        className="relative aspect-square bg-[#0F0F13] overflow-hidden cursor-pointer"
                      >
                        {src && (
                          <img src={src} alt={s.text_overlay || 'Tagged story'} referrerPolicy="no-referrer" className={`w-full h-full object-cover ${getFilterClass(s.filter_name)}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Full-Screen Settings and activity Screen */}
      {menuOpen && (
        <SettingsAndActivityView
          currentUserId={currentUserId}
          profile={profile}
          allProfiles={allProfiles}
          closeFriendIds={closeFriendIds}
          blockedByMeIds={blockedByMeIds}
          savedPosts={savedPosts}
          savedReels={savedReels}
          onClose={() => setMenuOpen(false)}
          onTogglePrivacy={togglePrivacyQuick}
          onToggleCloseFriend={toggleCloseFriend}
          onUnblockUser={onUnblockUser}
          onOpenPostModal={onOpenPostModal}
          onOpenReels={onOpenReels}
          onOpenNotifications={onOpenNotifications}
          onOpenAndroidHub={onOpenAndroidHub}
          onHighlightCreated={(hl) => setHighlights((prev) => [hl, ...prev])}
          onSignOut={onSignOut}
          onToast={onToast}
        />
      )}

      {/* Close Friends Manager Modal */}
      {closeFriendsOpen && (
        <div
          className="fixed inset-0 z-[106] bg-black/70 backdrop-blur-sm flex items-end lg:items-center justify-center"
          onClick={() => setCloseFriendsOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#0F0F13] border border-[#24242E] rounded-t-3xl lg:rounded-2xl max-h-[78vh] flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#24242E]">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Star className="w-4 h-4 text-[#22C55E] fill-[#22C55E]" />
                Close Friends
              </h3>
              <button type="button" onClick={() => setCloseFriendsOpen(false)} className="text-[#9494A3] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {allProfiles.length === 0 ? (
                <p className="text-xs text-[#9494A3] text-center py-8">No other profiles available yet.</p>
              ) : (
                allProfiles.map((p) => {
                  const selected = closeFriendIds.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleCloseFriend(p.id)}
                      className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-[#18181F] cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={p.avatar_url} username={p.username} size={40} />
                        <div className="min-w-0 text-left">
                          <p className="text-sm font-semibold text-white truncate">{p.username}</p>
                          {p.full_name && <p className="text-xs text-[#9494A3] truncate">{p.full_name}</p>}
                        </div>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                          selected ? 'bg-[#22C55E] border-[#22C55E] text-white' : 'border-[#3E3E50]'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Saved Items Modal */}
      {savedOpen && (
        <div
          className="fixed inset-0 z-[106] bg-black/70 backdrop-blur-sm flex items-end lg:items-center justify-center"
          onClick={() => setSavedOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-[#0F0F13] border border-[#24242E] rounded-t-3xl lg:rounded-2xl max-h-[80vh] flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#24242E]">
              <h3 className="text-sm font-semibold text-white">Saved items</h3>
              <button type="button" onClick={() => setSavedOpen(false)} className="text-[#9494A3] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {savedPosts.length === 0 && savedReels.length === 0 ? (
                <EmptyState
                  icon={<Bookmark className="w-6 h-6" />}
                  title="Nothing saved yet"
                  description="Bookmark posts or reels to view them here."
                />
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {savedPosts.map((p) => {
                    const src = safeMediaUrl(p.media_url);
                    return (
                      <button
                        key={`sv-p-${p.id}`}
                        type="button"
                        onClick={() => {
                          setSavedOpen(false);
                          onOpenPostModal(p);
                        }}
                        className="aspect-square bg-[#18181F] overflow-hidden rounded-lg cursor-pointer"
                      >
                        {src && <img src={src} alt={p.caption || 'Saved'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />}
                      </button>
                    );
                  })}
                  {savedReels.map((r) => {
                    const src = safeMediaUrl(r.video_url);
                    return (
                      <button
                        key={`sv-r-${r.id}`}
                        type="button"
                        onClick={() => {
                          setSavedOpen(false);
                          onOpenReels();
                        }}
                        className="relative aspect-square bg-[#18181F] overflow-hidden rounded-lg cursor-pointer"
                      >
                        {src && <video src={src} muted playsInline className="w-full h-full object-cover" />}
                        <Film className="absolute top-2 right-2 w-4 h-4 text-white" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Discover People Modal */}
      {discoverOpen && (
        <div
          className="fixed inset-0 z-[106] bg-black/70 backdrop-blur-sm flex items-end lg:items-center justify-center"
          onClick={() => setDiscoverOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#0F0F13] border border-[#24242E] rounded-t-3xl lg:rounded-2xl max-h-[75vh] flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#24242E]">
              <h3 className="text-sm font-semibold text-white">Discover people</h3>
              <button type="button" onClick={() => setDiscoverOpen(false)} className="text-[#9494A3] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {allProfiles.length === 0 ? (
                <p className="text-xs text-[#9494A3] text-center py-8">No other profiles found yet.</p>
              ) : (
                allProfiles.map((p) => {
                  const status = followsMap.get(p.id);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setDiscoverOpen(false);
                          onOpenProfile(p.id);
                        }}
                        className="flex items-center gap-3 min-w-0 cursor-pointer text-left"
                      >
                        <Avatar src={p.avatar_url} username={p.username} size={40} />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{p.username}</p>
                          {p.full_name && <p className="text-xs text-[#9494A3] truncate">{p.full_name}</p>}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFollow(p.id, Boolean(p.is_private))}
                        className={`h-8 px-3.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                          status ? 'bg-[#18181F] border border-[#2C2C38] text-white' : 'jovix-gradient text-white'
                        }`}
                      >
                        {status === 'accepted' ? 'Following' : status === 'pending' ? 'Requested' : 'Follow'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Note Editor Modal */}
      {noteOpen && (
        <div
          className="fixed inset-0 z-[106] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
          onClick={() => setNoteOpen(false)}
        >
          <form
            onSubmit={handleSaveNote}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#0F0F13] border border-[#24242E] rounded-2xl p-5 space-y-3.5 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Your profile note</h3>
              <button type="button" onClick={() => setNoteOpen(false)} className="text-[#9494A3] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              maxLength={60}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Try sharing a song..."
              autoFocus
              className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-white focus:outline-none focus:border-[#EC4899]"
            />
            <input
              type="text"
              value={noteMusicDraft}
              onChange={(e) => setNoteMusicDraft(e.target.value)}
              placeholder="Song title (optional)"
              className="w-full h-10 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-xs text-white focus:outline-none focus:border-[#EC4899]"
            />
            <button
              type="submit"
              disabled={!noteDraft.trim() || savingNote}
              className="w-full h-10 rounded-xl jovix-gradient text-white text-sm font-semibold disabled:opacity-50 cursor-pointer flex items-center justify-center"
            >
              {savingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Share note'}
            </button>
          </form>
        </div>
      )}

      {/* Profile Song Modal */}
      {songOpen && (
        <div
          className="fixed inset-0 z-[106] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
          onClick={() => setSongOpen(false)}
        >
          <form
            onSubmit={handleSaveSong}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#0F0F13] border border-[#24242E] rounded-2xl p-5 space-y-3.5 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Profile song</h3>
              <button type="button" onClick={() => setSongOpen(false)} className="text-[#9494A3] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={songTitleDraft}
              onChange={(e) => setSongTitleDraft(e.target.value)}
              placeholder="Song title & artist"
              required
              className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-white focus:outline-none focus:border-[#EC4899]"
            />
            <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#18181F] border border-dashed border-[#343442] cursor-pointer">
              <span className="text-xs text-[#C2C2CE] truncate">
                {songFileDraft ? songFileDraft.name : 'Upload audio preview (optional)'}
              </span>
              <span className="text-xs font-semibold text-[#EC4899]">Choose</span>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setSongFileDraft(f);
                    if (!songTitleDraft.trim()) setSongTitleDraft(f.name.replace(/\.[^.]+$/, ''));
                  }
                }}
                className="sr-only"
              />
            </label>
            <button
              type="submit"
              disabled={!songTitleDraft.trim() || savingSong}
              className="w-full h-10 rounded-xl jovix-gradient text-white text-sm font-semibold disabled:opacity-50 cursor-pointer flex items-center justify-center"
            >
              {savingSong ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save song'}
            </button>
          </form>
        </div>
      )}

      {/* New Highlight Modal */}
      {highlightOpen && (
        <div
          className="fixed inset-0 z-[106] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
          onClick={() => setHighlightOpen(false)}
        >
          <form
            onSubmit={handleCreateHighlight}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0F0F13] border border-[#24242E] rounded-2xl p-5 space-y-4 max-h-[80vh] flex flex-col animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">New Story Highlight</h3>
              <button type="button" onClick={() => setHighlightOpen(false)} className="text-[#9494A3] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={hlTitle}
              onChange={(e) => setHlTitle(e.target.value)}
              placeholder="Highlight title..."
              className="w-full h-10 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-white focus:outline-none focus:border-[#EC4899]"
            />
            <div className="flex-1 overflow-y-auto">
              {userStories.length === 0 ? (
                <p className="text-xs text-[#9494A3] text-center py-6">
                  Publish a story first to add it to a highlight.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {userStories.map((s) => {
                    const checked = hlSelectedIds.includes(s.id);
                    const src = safeMediaUrl(s.media_url);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          setHlSelectedIds((prev) =>
                            checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                          )
                        }
                        className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 cursor-pointer ${
                          checked ? 'border-[#EC4899]' : 'border-transparent'
                        }`}
                      >
                        {src && <img src={src} alt="Story" referrerPolicy="no-referrer" className="w-full h-full object-cover" />}
                        <span
                          className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center ${
                            checked ? 'bg-[#EC4899] text-white' : 'bg-black/50 border border-white/50'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={!hlTitle.trim() || hlSelectedIds.length === 0 || savingHl}
              className="w-full h-10 rounded-xl jovix-gradient text-white text-sm font-semibold disabled:opacity-50 cursor-pointer flex items-center justify-center"
            >
              {savingHl ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create highlight'}
            </button>
          </form>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-[106] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
          onClick={() => setEditing(false)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0F0F13] border border-[#24242E] rounded-2xl p-5 space-y-3.5 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#F5F5F7]">Edit profile</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#9494A3] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9494A3] mb-1">Full name</label>
              <input
                type="text"
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] focus:outline-none focus:border-[#EC4899]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9494A3] mb-1">Username</label>
              <input
                type="text"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] focus:outline-none focus:border-[#EC4899]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9494A3] mb-1">Bio</label>
              <textarea
                rows={3}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] focus:outline-none focus:border-[#EC4899] resize-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9494A3] mb-1">Website</label>
              <input
                type="text"
                value={editWebsite}
                onChange={(e) => setEditWebsite(e.target.value)}
                placeholder="https://example.com"
                className="w-full h-10 px-3 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] focus:outline-none focus:border-[#EC4899]"
              />
            </div>
            <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-[#F5F5F7]">Private account</p>
                <p className="text-xs text-[#9494A3]">Only approved followers see your content.</p>
              </div>
              <input
                type="checkbox"
                checked={editPrivate}
                onChange={(e) => setEditPrivate(e.target.checked)}
                className="w-5 h-5 accent-[#EC4899] cursor-pointer"
              />
            </label>
            <button
              type="submit"
              disabled={savingEdit}
              className="w-full h-11 rounded-xl jovix-gradient text-white text-sm font-semibold disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save changes'}
            </button>
          </form>
        </div>
      )}

      {/* Block Confirmation Modal */}
      {blockConfirmOpen && profile && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center px-4"
          onClick={() => !blocking && setBlockConfirmOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-[#14141B] border border-[#2C2C38] rounded-2xl overflow-hidden text-center animate-slide-up"
          >
            <div className="p-5 space-y-2">
              <h3 className="text-base font-bold text-[#F5F5F7]">
                Block @{profile.username}?
              </h3>
              <p className="text-xs text-[#9494A3] leading-relaxed">
                They won&apos;t be able to find your profile, posts, reels, or stories, and any follow or Close Friends connections will be removed.
              </p>
            </div>
            <div className="border-t border-[#24242E]">
              <button
                type="button"
                disabled={blocking}
                onClick={handleConfirmBlock}
                className="w-full h-12 text-sm font-bold text-[#EF4444] hover:bg-[#2B1217] cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {blocking ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Block'}
              </button>
            </div>
            <div className="border-t border-[#24242E]">
              <button
                type="button"
                disabled={blocking}
                onClick={() => setBlockConfirmOpen(false)}
                className="w-full h-12 text-sm font-medium text-[#E4E4EC] hover:bg-[#1C1C26] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
