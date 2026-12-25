import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  Plus,
  Music,
  MapPin,
  Volume2,
  VolumeX,
  Pause,
  Play,
  ImagePlus,
  Loader2,
  Film,
  MoreVertical,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getFilterClass, safeMediaUrl, timeAgo, formatCount, formatError } from '../lib/helpers';
import type { Post, Profile, Reel, StoryGroup, StoryReshareCard } from '../types/database';
import { Avatar, EmptyState, MentionText } from './JovixPrimitives';

type HomeFeedItem =
  | { kind: 'post'; id: string; createdAt: string; data: Post }
  | { kind: 'reel'; id: string; createdAt: string; data: Reel };

interface HomeFeedViewProps {
  currentUserId: string;
  currentProfile: Profile | null;
  storyGroups: StoryGroup[];
  posts: Post[];
  reels: Reel[];
  loading: boolean;
  onRefresh: () => void;
  onOpenStoryGroup: (index: number) => void;
  onOpenCreate: (mode: 'post' | 'reel' | 'story') => void;
  onOpenComments: (targetId: string, ownerId: string, kind?: 'post' | 'reel') => void;
  onOpenShare: (
    title: string,
    text: string,
    url?: string,
    reshareItem?: StoryReshareCard | null,
    mediaType?: 'image' | 'video'
  ) => void;
  onOpenProfile: (usernameOrId: string, byUsername?: boolean) => void;
  onOpenReel: (reelId: string) => void;
  onOpenAudio?: (
    audioName: string,
    audioUrl?: string | null,
    meta?: { sourceReelId?: string | null; musicId?: string | null }
  ) => void;
  isStoryViewerOpen?: boolean;
  onPostMutated: (postId: string, patch: Partial<Post>) => void;
  onReelMutated: (reelId: string, patch: Partial<Reel>) => void;
  onDeletePost: (post: Post) => Promise<void>;
  onDeleteReel: (reel: Reel) => Promise<void>;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

export function HomeFeedView({
  currentUserId,
  currentProfile,
  storyGroups,
  posts,
  reels,
  loading,
  onOpenStoryGroup,
  onOpenCreate,
  onOpenComments,
  onOpenShare,
  onOpenProfile,
  onOpenReel,
  onOpenAudio,
  isStoryViewerOpen = false,
  onPostMutated,
  onReelMutated,
  onDeletePost,
  onDeleteReel,
  onToast,
}: HomeFeedViewProps) {
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [isFeedMuted, setIsFeedMuted] = useState(true);
  const feedRootRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const visibilityMapRef = useRef<Map<string, number>>(new Map());
  const observedElsRef = useRef<Map<string, HTMLElement>>(new Map());
  const isStoryViewerOpenRef = useRef(isStoryViewerOpen);

  useEffect(() => {
    isStoryViewerOpenRef.current = isStoryViewerOpen;
  }, [isStoryViewerOpen]);

  const pauseAllFeedMedia = useCallback(() => {
    setActiveVideoId(null);
    if (audioRef.current) {
      audioRef.current.pause();
      setActiveAudioId(null);
    }
    const root = feedRootRef.current;
    if (root) {
      root.querySelectorAll('video').forEach((v) => {
        try {
          v.pause();
          v.muted = true;
        } catch {
          // Ignore pause errors
        }
      });
    }
  }, []);

  const recomputeActiveVideo = useCallback(() => {
    if (isStoryViewerOpenRef.current || (typeof document !== 'undefined' && document.hidden)) {
      setActiveVideoId(null);
      return;
    }
    let bestId: string | null = null;
    let bestRatio = 0;
    visibilityMapRef.current.forEach((ratio, id) => {
      if (ratio >= 0.65 && ratio > bestRatio) {
        bestRatio = ratio;
        bestId = id;
      }
    });
    setActiveVideoId(bestId);
  }, []);

  useEffect(() => {
    if (isStoryViewerOpen) {
      pauseAllFeedMedia();
    } else {
      recomputeActiveVideo();
    }
  }, [isStoryViewerOpen, pauseAllFeedMedia, recomputeActiveVideo]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.getAttribute('data-feed-video-id');
          if (!id) continue;
          visibilityMapRef.current.set(id, entry.intersectionRatio);
        }
        recomputeActiveVideo();
      },
      { threshold: [0, 0.25, 0.5, 0.65, 0.85, 1.0] }
    );
    observerRef.current = observer;
    observedElsRef.current.forEach((el) => observer.observe(el));

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setActiveVideoId(null);
        if (audioRef.current) {
          audioRef.current.pause();
          setActiveAudioId(null);
        }
      } else {
        recomputeActiveVideo();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      observer.disconnect();
      observerRef.current = null;
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [recomputeActiveVideo]);

  const registerVideoCard = useCallback((itemId: string, el: HTMLElement | null) => {
    const prev = observedElsRef.current.get(itemId);
    if (prev && prev !== el) {
      observerRef.current?.unobserve(prev);
      observedElsRef.current.delete(itemId);
      visibilityMapRef.current.delete(itemId);
    }
    if (el) {
      observedElsRef.current.set(itemId, el);
      observerRef.current?.observe(el);
    } else if (prev) {
      observerRef.current?.unobserve(prev);
      observedElsRef.current.delete(itemId);
      visibilityMapRef.current.delete(itemId);
    }
  }, []);

  // Ensure background track audio stops whenever a feed video becomes active
  useEffect(() => {
    if (activeVideoId && audioRef.current) {
      audioRef.current.pause();
      setActiveAudioId(null);
    }
  }, [activeVideoId]);

  const feedItems: HomeFeedItem[] = useMemo(() => {
    const combined: HomeFeedItem[] = [
      ...posts.map((p) => ({ kind: 'post' as const, id: `post-${p.id}`, createdAt: p.created_at, data: p })),
      ...reels.map((r) => ({ kind: 'reel' as const, id: `reel-${r.id}`, createdAt: r.created_at, data: r })),
    ];
    combined.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return combined;
  }, [posts, reels]);

  const toggleMusic = (itemId: string, musicName?: string | null, musicUrl?: string | null) => {
    const src = safeMediaUrl(musicUrl);
    if (!src) {
      onToast(musicName ? `Track: ${musicName}` : 'No audio preview attached');
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    if (activeAudioId === itemId) {
      audio.pause();
      setActiveAudioId(null);
    } else {
      setIsFeedMuted(true);
      audio.src = src;
      audio.play().catch(() => {});
      setActiveAudioId(itemId);
    }
  };

  return (
    <div ref={feedRootRef} className="w-full max-w-[630px] mx-auto pb-8 lg:pb-10">
      <audio ref={audioRef} loop onEnded={() => setActiveAudioId(null)} />

      {/* Stories Tray */}
      <section className="px-4 py-4 border-b border-[#1D1D26] overflow-x-auto no-scrollbar">
        <div className="flex items-start gap-4 min-w-max">
          {(() => {
            const myStoryGroupIndex = storyGroups.findIndex(
              (g) => g.profile.id === currentUserId
            );
            const hasMyActiveStory = myStoryGroupIndex >= 0;

            return (
              <div className="flex flex-col items-center gap-1.5 w-[72px] shrink-0">
                <div className="relative group">
                  <button
                    type="button"
                    onClick={() => {
                      if (hasMyActiveStory) {
                        onOpenStoryGroup(myStoryGroupIndex);
                      } else {
                        onOpenCreate('story');
                      }
                    }}
                    className="cursor-pointer transition-transform group-hover:scale-[1.03] focus:outline-none"
                    aria-label={hasMyActiveStory ? 'View your active story' : 'Create your story'}
                  >
                    {hasMyActiveStory ? (
                      <Avatar
                        src={currentProfile?.avatar_url}
                        username={currentProfile?.username || 'You'}
                        size={60}
                        ring
                      />
                    ) : (
                      <div className="w-[64px] h-[64px] rounded-full bg-[#14141B] border border-[#282834] p-[2px] flex items-center justify-center">
                        <Avatar
                          src={currentProfile?.avatar_url}
                          username={currentProfile?.username || 'You'}
                          size={58}
                        />
                      </div>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenCreate('story');
                    }}
                    aria-label="Add to your story"
                    title="Add to your story"
                    className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full jovix-gradient border-2 border-[#050507] flex items-center justify-center text-white hover:scale-110 transition-transform cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
                  </button>
                </div>
                <span className="text-[11px] font-medium text-[#C2C2CE] truncate w-full text-center">
                  Your story
                </span>
              </div>
            );
          })()}

          {storyGroups.map((group, idx) => {
            if (group.profile.id === currentUserId) return null;
            return (
              <button
                key={group.profile.id}
                type="button"
                onClick={() => onOpenStoryGroup(idx)}
                className="flex flex-col items-center gap-1.5 w-[72px] cursor-pointer group shrink-0"
              >
                <div className="transition-transform group-hover:scale-[1.03]">
                  <Avatar
                    src={group.profile.avatar_url}
                    username={group.profile.username}
                    size={60}
                    ring
                  />
                </div>
                <span className="text-[11px] font-medium text-[#F5F5F7] truncate w-full text-center">
                  {group.profile.username}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Merged Posts + Reels Feed sorted chronologically by created_at DESC */}
      <section className="px-0 sm:px-4 pt-4 space-y-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-[#9494A3]">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span className="text-sm">Loading feed...</span>
          </div>
        ) : feedItems.length === 0 ? (
          <div className="px-4 sm:px-0">
            <EmptyState
              icon={<ImagePlus className="w-6 h-6" />}
              title="Your feed is quiet"
              description="Share your first photo, video, or reel to bring Jovix to life. Everything here comes directly from your live Supabase backend."
              ctaLabel="Create first post"
              onCta={() => onOpenCreate('post')}
            />
          </div>
        ) : (
          feedItems.map((item) =>
            item.kind === 'post' ? (
              <FeedPostCard
                key={item.id}
                itemId={item.id}
                post={item.data}
                currentUserId={currentUserId}
                isAudioPlaying={activeAudioId === item.id}
                isActiveVideo={!isStoryViewerOpen && activeVideoId === item.id}
                isFeedMuted={isFeedMuted}
                registerVideoCard={registerVideoCard}
                onToggleFeedMute={() => {
                  if (isStoryViewerOpen) return;
                  const next = !isFeedMuted;
                  setIsFeedMuted(next);
                  if (!next) setActiveVideoId(item.id);
                }}
                onToggleAudio={() =>
                  toggleMusic(item.id, item.data.music_name, item.data.music_url)
                }
                onOpenComments={() => onOpenComments(item.data.id, item.data.user_id, 'post')}
                onOpenShare={() => {
                  const isPublic = !item.data.profile?.is_private;
                  const reshare: StoryReshareCard | null = isPublic
                    ? {
                        kind: 'post',
                        id: item.data.id,
                        mediaUrl: item.data.media_url,
                        mediaType: item.data.media_type,
                        creatorUsername: item.data.profile?.username || 'user',
                        creatorAvatarUrl: item.data.profile?.avatar_url,
                        caption: item.data.caption,
                      }
                    : null;
                  onOpenShare(
                    `${item.data.profile?.username || 'Post'} on Jovix`,
                    item.data.caption ||
                      `Check out @${item.data.profile?.username || 'this post'} on Jovix`,
                    item.data.media_url,
                    reshare,
                    item.data.media_type
                  );
                }}
                onOpenProfile={onOpenProfile}
                onPostMutated={onPostMutated}
                onDelete={() => onDeletePost(item.data)}
                onToast={onToast}
              />
            ) : (
              <FeedReelCard
                key={item.id}
                itemId={item.id}
                reel={item.data}
                currentUserId={currentUserId}
                isAudioPlaying={activeAudioId === item.id}
                isActiveVideo={!isStoryViewerOpen && activeVideoId === item.id}
                isFeedMuted={isFeedMuted}
                registerVideoCard={registerVideoCard}
                onToggleFeedMute={() => {
                  if (isStoryViewerOpen) return;
                  const next = !isFeedMuted;
                  setIsFeedMuted(next);
                  if (!next) setActiveVideoId(item.id);
                }}
                onToggleAudio={() =>
                  toggleMusic(item.id, item.data.audio_name, item.data.music_url)
                }
                onOpenReel={() => onOpenReel(item.data.id)}
                onOpenAudio={onOpenAudio}
                onOpenComments={() => onOpenComments(item.data.id, item.data.user_id, 'reel')}
                onOpenShare={() => {
                  const isPublic = !item.data.profile?.is_private;
                  const reshare: StoryReshareCard | null = isPublic
                    ? {
                        kind: 'reel',
                        id: item.data.id,
                        mediaUrl: item.data.video_url,
                        mediaType: 'video',
                        creatorUsername: item.data.profile?.username || 'user',
                        creatorAvatarUrl: item.data.profile?.avatar_url,
                        caption: item.data.caption,
                      }
                    : null;
                  onOpenShare(
                    `${item.data.profile?.username || 'Reel'} on Jovix`,
                    item.data.caption ||
                      `Watch @${item.data.profile?.username || 'this reel'} on Jovix`,
                    item.data.video_url,
                    reshare,
                    'video'
                  );
                }}
                onOpenProfile={onOpenProfile}
                onReelMutated={onReelMutated}
                onDelete={() => onDeleteReel(item.data)}
                onToast={onToast}
              />
            )
          )
        )}
      </section>
    </div>
  );
}

function FeedReelCard({
  itemId,
  reel,
  currentUserId,
  isAudioPlaying,
  isActiveVideo,
  isFeedMuted,
  registerVideoCard,
  onToggleFeedMute,
  onToggleAudio,
  onOpenReel,
  onOpenAudio,
  onOpenComments,
  onOpenShare,
  onOpenProfile,
  onReelMutated,
  onDelete,
  onToast,
}: {
  itemId: string;
  reel: Reel;
  currentUserId: string;
  isAudioPlaying: boolean;
  isActiveVideo: boolean;
  isFeedMuted: boolean;
  registerVideoCard: (itemId: string, el: HTMLElement | null) => void;
  onToggleFeedMute: () => void;
  onToggleAudio: () => void;
  onOpenReel: () => void;
  onOpenAudio?: (
    audioName: string,
    audioUrl?: string | null,
    meta?: { sourceReelId?: string | null; musicId?: string | null }
  ) => void;
  onOpenComments: () => void;
  onOpenShare: () => void;
  onOpenProfile: (usernameOrId: string, byUsername?: boolean) => void;
  onReelMutated: (reelId: string, patch: Partial<Reel>) => void;
  onDelete: () => Promise<void>;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaContainerRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isOwn = reel.user_id === currentUserId;
  const videoSrc = safeMediaUrl(reel.video_url);
  const filterClass = getFilterClass(reel.filter_name);
  const liked = Boolean(reel.is_liked);
  const saved = Boolean(reel.is_saved);
  const likesCount = reel.likes_count || 0;
  const commentsCount = reel.comments_count || 0;

  useEffect(() => {
    registerVideoCard(itemId, mediaContainerRef.current);
    return () => registerVideoCard(itemId, null);
  }, [itemId, registerVideoCard]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isActiveVideo) {
      v.muted = isFeedMuted;
      v.play().catch(() => {});
    } else {
      v.pause();
      v.muted = true;
    }
  }, [isActiveVideo, isFeedMuted]);

  useEffect(() => {
    const v = videoRef.current;
    return () => {
      if (v) {
        v.pause();
        v.muted = true;
      }
    };
  }, []);

  const setLikeState = async (nextLiked: boolean) => {
    if (nextLiked === liked) return;
    const nextCount = Math.max(0, likesCount + (nextLiked ? 1 : -1));
    onReelMutated(reel.id, { is_liked: nextLiked, likes_count: nextCount });
    try {
      if (nextLiked) {
        const { error } = await supabase.from('likes').insert({
          user_id: currentUserId,
          reel_id: reel.id,
        });
        if (error) throw error;
        if (reel.user_id !== currentUserId) {
          await supabase.from('notifications').insert({
            user_id: reel.user_id,
            actor_id: currentUserId,
            type: 'like',
            reel_id: reel.id,
            is_read: false,
          });
        }
      } else {
        const { error } = await supabase
          .from('likes')
          .delete()
          .eq('user_id', currentUserId)
          .eq('reel_id', reel.id);
        if (error) throw error;
      }
    } catch (err) {
      onReelMutated(reel.id, { is_liked: liked, likes_count: likesCount });
      onToast(formatError(err), 'error');
    }
  };

  const toggleSave = async () => {
    const nextSaved = !saved;
    onReelMutated(reel.id, { is_saved: nextSaved });
    try {
      if (nextSaved) {
        const { error } = await supabase.from('saved_items').insert({
          user_id: currentUserId,
          reel_id: reel.id,
        });
        if (error) throw error;
        onToast('Reel saved');
      } else {
        const { error } = await supabase
          .from('saved_items')
          .delete()
          .eq('user_id', currentUserId)
          .eq('reel_id', reel.id);
        if (error) throw error;
        onToast('Removed from saved');
      }
    } catch (err) {
      onReelMutated(reel.id, { is_saved: saved });
      onToast(formatError(err), 'error');
    }
  };

  return (
    <article className="bg-[#0F0F13] sm:border border-y sm:rounded-2xl border-[#1F1F29] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => onOpenProfile(reel.user_id, false)}
          className="flex items-center gap-3 min-w-0 cursor-pointer text-left"
        >
          <Avatar
            src={reel.profile?.avatar_url}
            username={reel.profile?.username || 'user'}
            size={38}
            ring
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-[#F5F5F7] truncate">
                {reel.profile?.username || 'user'}
              </span>
              <span className="text-xs text-[#6E6E7F]" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-[#9494A3] shrink-0">{timeAgo(reel.created_at)}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#C9C9D4] truncate">
              <Film className="w-3 h-3 text-[#EC4899] shrink-0" />
              <span>Reel</span>
              {reel.audio_name && (
                <>
                  <span className="text-[#6E6E7F]" aria-hidden="true">·</span>
                  <span className="truncate">{reel.audio_name}</span>
                </>
              )}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0 relative">
          {reel.music_url && (
            <button
              type="button"
              onClick={onToggleAudio}
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isAudioPlaying
                  ? 'jovix-gradient text-white'
                  : 'bg-[#18181F] text-[#C2C2CE] hover:text-white border border-[#282834]'
              }`}
              aria-label={isAudioPlaying ? 'Pause audio preview' : 'Play audio preview'}
            >
              {isAudioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
          )}
          {isOwn && (
            <>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#9494A3] hover:text-white hover:bg-[#18181F] cursor-pointer"
                aria-label="Reel options"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-11 z-30 min-w-[148px] bg-[#16161E] border border-[#2C2C38] rounded-xl shadow-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDeleteOpen(true);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-red-400 hover:bg-red-500/10 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete reel</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Inline Reel Preview — tap to open full-screen Reels player */}
      <div
        ref={mediaContainerRef}
        data-feed-video-id={itemId}
        onClick={onOpenReel}
        className="relative w-full aspect-[4/5] sm:aspect-[4/5] bg-[#07070A] overflow-hidden cursor-pointer select-none group"
      >
        {videoSrc ? (
          <video
            ref={videoRef}
            src={videoSrc}
            playsInline
            loop
            preload="metadata"
            muted={isFeedMuted || !isActiveVideo}
            className={`w-full h-full object-cover ${filterClass}`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm text-[#6E6E7F]">
            Video unavailable
          </div>
        )}

        {/* Top-left Reels Badge Icon */}
        <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white text-[11px] font-bold">
          <Film className="w-3.5 h-3.5 text-[#EC4899]" />
          <span>Reel</span>
        </div>

        {/* Bottom Audio Pill — opens Audio Page */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenAudio?.(
              (reel.music_title || reel.song_name || reel.audio_name || 'Original audio').trim(),
              reel.audio_url || reel.music_url,
              { sourceReelId: reel.id, musicId: reel.music_id }
            );
          }}
          className="absolute bottom-3 left-3 max-w-[72%] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 hover:bg-black/80 backdrop-blur-md border border-white/15 text-white text-[11px] font-medium cursor-pointer"
          aria-label={`Open audio page for ${reel.music_title || reel.song_name || reel.audio_name || 'Original audio'}`}
        >
          <Music className="w-3 h-3 text-[#FACC15] shrink-0" />
          <span className="truncate">
            {reel.music_title || reel.song_name || reel.audio_name || 'Original audio'}
          </span>
        </button>

        {/* Exclusive Feed Mute / Unmute */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFeedMute();
          }}
          className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer"
          aria-label={isFeedMuted ? 'Unmute feed video' : 'Mute feed video'}
        >
          {isFeedMuted || !isActiveVideo ? (
            <VolumeX className="w-4 h-4" />
          ) : (
            <Volume2 className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Action bar */}
      <div className="px-4 pt-3 pb-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1 -ml-2">
            <button
              type="button"
              onClick={() => setLikeState(!liked)}
              className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-[#18181F] transition-colors cursor-pointer"
              aria-label={liked ? 'Unlike reel' : 'Like reel'}
            >
              <Heart
                className={`w-6 h-6 transition-transform active:scale-90 ${
                  liked ? 'fill-[#EC4899] text-[#EC4899]' : 'text-[#F5F5F7]'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onOpenComments}
              className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-[#18181F] transition-colors cursor-pointer"
              aria-label="Open reel comments"
            >
              <MessageCircle className="w-6 h-6 text-[#F5F5F7]" />
            </button>
            <button
              type="button"
              onClick={onOpenShare}
              className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-[#18181F] transition-colors cursor-pointer"
              aria-label="Share reel"
            >
              <Send className="w-5 h-5 text-[#F5F5F7]" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleSave}
            className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center hover:bg-[#18181F] transition-colors cursor-pointer"
            aria-label={saved ? 'Remove saved reel' : 'Save reel'}
          >
            <Bookmark
              className={`w-6 h-6 transition-transform active:scale-90 ${
                saved ? 'fill-[#F5F5F7] text-[#F5F5F7]' : 'text-[#F5F5F7]'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F7] tabular-nums mb-1">
          <span>
            {formatCount(likesCount)} {likesCount === 1 ? 'like' : 'likes'}
          </span>
          {commentsCount > 0 && (
            <>
              <span className="text-[#6E6E7F]" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenComments}
                className="font-normal text-[#9494A3] hover:text-[#F5F5F7] cursor-pointer"
              >
                {formatCount(commentsCount)} {commentsCount === 1 ? 'comment' : 'comments'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onOpenReel}
            className="ml-auto text-xs font-semibold text-[#EC4899] hover:text-[#FF6B2B] cursor-pointer"
          >
            Watch full reel
          </button>
        </div>

        {reel.caption && (
          <p className="text-sm text-[#E4E4EC] leading-relaxed break-words">
            <button
              type="button"
              onClick={() => onOpenProfile(reel.user_id, false)}
              className="font-semibold text-[#F5F5F7] mr-1.5 hover:text-[#EC4899] cursor-pointer"
            >
              {reel.profile?.username || 'user'}
            </button>
            <MentionText
              text={reel.caption}
              onMentionClick={(u) => onOpenProfile(u, true)}
            />
          </p>
        )}
      </div>

      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deleting && setConfirmDeleteOpen(false)}
        >
          <div
            className="w-full max-w-xs bg-[#14141C] border border-[#2A2A36] rounded-2xl p-5 space-y-4 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-[#F5F5F7]">Delete reel?</h3>
              <p className="text-xs text-[#9494A3] leading-relaxed">
                This will permanently remove this reel from your profile and feed.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onDelete();
                    setConfirmDeleteOpen(false);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="w-full h-10 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="w-full h-10 rounded-xl bg-[#1F1F29] hover:bg-[#2A2A36] text-[#F5F5F7] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function FeedPostCard({
  itemId,
  post,
  currentUserId,
  isAudioPlaying,
  isActiveVideo,
  isFeedMuted,
  registerVideoCard,
  onToggleFeedMute,
  onToggleAudio,
  onOpenComments,
  onOpenShare,
  onOpenProfile,
  onPostMutated,
  onDelete,
  onToast,
}: {
  itemId: string;
  post: Post;
  currentUserId: string;
  isAudioPlaying: boolean;
  isActiveVideo: boolean;
  isFeedMuted: boolean;
  registerVideoCard: (itemId: string, el: HTMLElement | null) => void;
  onToggleFeedMute: () => void;
  onToggleAudio: () => void;
  onOpenComments: () => void;
  onOpenShare: () => void;
  onOpenProfile: (usernameOrId: string, byUsername?: boolean) => void;
  onPostMutated: (postId: string, patch: Partial<Post>) => void;
  onDelete: () => Promise<void>;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}) {
  const [heartBurst, setHeartBurst] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const lastTapRef = useRef<number>(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaContainerRef = useRef<HTMLDivElement | null>(null);
  const isOwn = post.user_id === currentUserId;

  const mediaSrc = safeMediaUrl(post.media_url);
  const filterClass = getFilterClass(post.filter_name);
  const liked = Boolean(post.is_liked);
  const saved = Boolean(post.is_saved);
  const likesCount = post.likes_count || 0;
  const commentsCount = post.comments_count || 0;

  useEffect(() => {
    if (post.media_type !== 'video') return;
    registerVideoCard(itemId, mediaContainerRef.current);
    return () => registerVideoCard(itemId, null);
  }, [itemId, post.media_type, registerVideoCard]);

  useEffect(() => {
    if (post.media_type !== 'video') return;
    const v = videoRef.current;
    if (!v) return;
    if (isActiveVideo) {
      v.muted = isFeedMuted;
      v.play().catch(() => {});
    } else {
      v.pause();
      v.muted = true;
    }
  }, [isActiveVideo, isFeedMuted, post.media_type]);

  useEffect(() => {
    const v = videoRef.current;
    return () => {
      if (v) {
        v.pause();
        v.muted = true;
      }
    };
  }, []);

  const setLikeState = async (nextLiked: boolean) => {
    if (nextLiked === liked) return;
    const nextCount = Math.max(0, likesCount + (nextLiked ? 1 : -1));
    onPostMutated(post.id, { is_liked: nextLiked, likes_count: nextCount });
    try {
      if (nextLiked) {
        const { error } = await supabase.from('likes').insert({
          user_id: currentUserId,
          post_id: post.id,
        });
        if (error) throw error;
        if (post.user_id !== currentUserId) {
          await supabase.from('notifications').insert({
            user_id: post.user_id,
            actor_id: currentUserId,
            type: 'like',
            post_id: post.id,
            is_read: false,
          });
        }
      } else {
        const { error } = await supabase
          .from('likes')
          .delete()
          .eq('user_id', currentUserId)
          .eq('post_id', post.id);
        if (error) throw error;
      }
    } catch (err) {
      onPostMutated(post.id, { is_liked: liked, likes_count: likesCount });
      onToast(formatError(err), 'error');
    }
  };

  const toggleSave = async () => {
    const nextSaved = !saved;
    onPostMutated(post.id, { is_saved: nextSaved });
    try {
      if (nextSaved) {
        const { error } = await supabase.from('saved_items').insert({
          user_id: currentUserId,
          post_id: post.id,
        });
        if (error) throw error;
        onToast('Saved to bookmarks');
      } else {
        const { error } = await supabase
          .from('saved_items')
          .delete()
          .eq('user_id', currentUserId)
          .eq('post_id', post.id);
        if (error) throw error;
        onToast('Removed from saved');
      }
    } catch (err) {
      onPostMutated(post.id, { is_saved: saved });
      onToast(formatError(err), 'error');
    }
  };

  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      setHeartBurst(true);
      window.setTimeout(() => setHeartBurst(false), 780);
      if (!liked) {
        setLikeState(true);
      }
    }
    lastTapRef.current = now;
  };

  return (
    <article className="bg-[#0F0F13] sm:border border-y sm:rounded-2xl border-[#1F1F29] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => onOpenProfile(post.user_id, false)}
          className="flex items-center gap-3 min-w-0 cursor-pointer text-left"
        >
          <Avatar
            src={post.profile?.avatar_url}
            username={post.profile?.username || 'user'}
            size={38}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-[#F5F5F7] truncate">
                {post.profile?.username || 'user'}
              </span>
              <span className="text-xs text-[#6E6E7F]" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-[#9494A3] shrink-0">{timeAgo(post.created_at)}</span>
            </div>
            {(post.location || post.music_name) && (
              <div className="flex items-center gap-2 text-xs text-[#9494A3] truncate">
                {post.location && (
                  <span className="inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {post.location}
                  </span>
                )}
                {post.location && post.music_name && <span aria-hidden="true">·</span>}
                {post.music_name && (
                  <span className="inline-flex items-center gap-1 truncate text-[#C9C9D4]">
                    <Music className="w-3 h-3 shrink-0 text-[#EC4899]" />
                    {post.music_name}
                  </span>
                )}
              </div>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0 relative">
          {post.music_url && (
            <button
              type="button"
              onClick={onToggleAudio}
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isAudioPlaying
                  ? 'jovix-gradient text-white'
                  : 'bg-[#18181F] text-[#C2C2CE] hover:text-white border border-[#282834]'
              }`}
              aria-label={isAudioPlaying ? 'Pause music preview' : 'Play music preview'}
            >
              {isAudioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
          )}
          {isOwn && (
            <>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#9494A3] hover:text-white hover:bg-[#18181F] cursor-pointer"
                aria-label="Post options"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-11 z-30 min-w-[148px] bg-[#16161E] border border-[#2C2C38] rounded-xl shadow-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDeleteOpen(true);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-red-400 hover:bg-red-500/10 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete post</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Media viewport */}
      <div
        ref={post.media_type === 'video' ? mediaContainerRef : undefined}
        data-feed-video-id={post.media_type === 'video' ? itemId : undefined}
        className="relative w-full aspect-[4/5] sm:aspect-square bg-[#07070A] overflow-hidden cursor-pointer select-none"
        onClick={handleMediaTap}
      >
        {mediaSrc && post.media_type === 'video' ? (
          <>
            <video
              ref={videoRef}
              src={mediaSrc}
              playsInline
              loop
              preload="metadata"
              muted={isFeedMuted || !isActiveVideo}
              className={`w-full h-full object-cover ${filterClass}`}
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFeedMute();
              }}
              className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer"
              aria-label={isFeedMuted ? 'Unmute video' : 'Mute video'}
            >
              {isFeedMuted || !isActiveVideo ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </>
        ) : mediaSrc ? (
          <img
            src={mediaSrc}
            alt={post.caption || `Post by ${post.profile?.username || 'user'}`}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover ${filterClass}`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm text-[#6E6E7F]">
            Media unavailable
          </div>
        )}

        {heartBurst && (
          <Heart className="absolute left-1/2 top-1/2 w-24 h-24 fill-white text-white drop-shadow-2xl pointer-events-none animate-heart-pop" />
        )}
      </div>

      {/* Action bar */}
      <div className="px-4 pt-3 pb-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1 -ml-2">
            <button
              type="button"
              onClick={() => setLikeState(!liked)}
              className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-[#18181F] transition-colors cursor-pointer"
              aria-label={liked ? 'Unlike post' : 'Like post'}
            >
              <Heart
                className={`w-6 h-6 transition-transform active:scale-90 ${
                  liked ? 'fill-[#EC4899] text-[#EC4899]' : 'text-[#F5F5F7]'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onOpenComments}
              className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-[#18181F] transition-colors cursor-pointer"
              aria-label="Open comments"
            >
              <MessageCircle className="w-6 h-6 text-[#F5F5F7]" />
            </button>
            <button
              type="button"
              onClick={onOpenShare}
              className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-[#18181F] transition-colors cursor-pointer"
              aria-label="Share post"
            >
              <Send className="w-5 h-5 text-[#F5F5F7]" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleSave}
            className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center hover:bg-[#18181F] transition-colors cursor-pointer"
            aria-label={saved ? 'Remove bookmark' : 'Save post'}
          >
            <Bookmark
              className={`w-6 h-6 transition-transform active:scale-90 ${
                saved ? 'fill-[#F5F5F7] text-[#F5F5F7]' : 'text-[#F5F5F7]'
              }`}
            />
          </button>
        </div>

        {/* Counts metadata — unboxed text with tabular numerals */}
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F7] tabular-nums mb-1">
          <span>
            {formatCount(likesCount)} {likesCount === 1 ? 'like' : 'likes'}
          </span>
          {commentsCount > 0 && (
            <>
              <span className="text-[#6E6E7F]" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={onOpenComments}
                className="font-normal text-[#9494A3] hover:text-[#F5F5F7] cursor-pointer"
              >
                {formatCount(commentsCount)} {commentsCount === 1 ? 'comment' : 'comments'}
              </button>
            </>
          )}
        </div>

        {/* Caption with clickable @mentions */}
        {post.caption && (
          <p className="text-sm text-[#E4E4EC] leading-relaxed break-words">
            <button
              type="button"
              onClick={() => onOpenProfile(post.user_id, false)}
              className="font-semibold text-[#F5F5F7] mr-1.5 hover:text-[#EC4899] cursor-pointer"
            >
              {post.profile?.username || 'user'}
            </button>
            <MentionText
              text={post.caption}
              onMentionClick={(u) => onOpenProfile(u, true)}
            />
          </p>
        )}

        {/* Tagged mentions list */}
        {post.mentions && post.mentions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-[#9494A3]">
            <span>With</span>
            {post.mentions.map((uname) => (
              <button
                key={uname}
                type="button"
                onClick={() => onOpenProfile(uname.replace(/^@/, ''), true)}
                className="text-[#EC4899] hover:text-[#FF6B2B] font-medium cursor-pointer"
              >
                @{uname.replace(/^@/, '')}
              </button>
            ))}
          </div>
        )}
      </div>

      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deleting && setConfirmDeleteOpen(false)}
        >
          <div
            className="w-full max-w-xs bg-[#14141C] border border-[#2A2A36] rounded-2xl p-5 space-y-4 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-[#F5F5F7]">Delete post?</h3>
              <p className="text-xs text-[#9494A3] leading-relaxed">
                This will permanently remove this post from your profile and feed.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onDelete();
                    setConfirmDeleteOpen(false);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="w-full h-10 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="w-full h-10 rounded-xl bg-[#1F1F29] hover:bg-[#2A2A36] text-[#F5F5F7] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
