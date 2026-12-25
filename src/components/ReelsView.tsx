import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  Volume2,
  VolumeX,
  Music,
  Film,
  Loader2,
  MoreVertical,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getFilterClass, safeMediaUrl, formatCount, formatError } from '../lib/helpers';
import type { FollowRow, Reel, StoryReshareCard } from '../types/database';
import { Avatar, EmptyState, MentionText } from './JovixPrimitives';

interface ReelsViewProps {
  currentUserId: string;
  reels: Reel[];
  initialReelId?: string | null;
  onClearInitialReel?: () => void;
  followsMap: Map<string, FollowRow['status']>;
  loading: boolean;
  onOpenCreate: (mode: 'reel') => void;
  onOpenComments: (reelId: string, ownerId: string) => void;
  onOpenShare: (
    title: string,
    text: string,
    url?: string,
    reshareItem?: StoryReshareCard | null,
    mediaType?: 'image' | 'video'
  ) => void;
  onOpenProfile: (usernameOrId: string, byUsername?: boolean) => void;
  onOpenAudio?: (
    audioName: string,
    audioUrl?: string | null,
    meta?: { sourceReelId?: string | null; musicId?: string | null }
  ) => void;
  onReelMutated: (reelId: string, patch: Partial<Reel>) => void;
  onDeleteReel: (reel: Reel) => Promise<void>;
  onToggleFollow: (targetUserId: string, targetIsPrivate: boolean) => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

export function ReelsView({
  currentUserId,
  reels,
  initialReelId,
  onClearInitialReel,
  followsMap,
  loading,
  onOpenCreate,
  onOpenComments,
  onOpenShare,
  onOpenProfile,
  onOpenAudio,
  onReelMutated,
  onDeleteReel,
  onToggleFollow,
  onToast,
}: ReelsViewProps) {
  const [muted, setMuted] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(initialReelId || reels[0]?.id || null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!initialReelId || !containerRef.current) return;
    const el = containerRef.current.querySelector(`[data-reel-id="${CSS.escape(initialReelId)}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'start' });
      setActiveId(initialReelId);
    }
    onClearInitialReel?.();
  }, [initialReelId, reels.length, onClearInitialReel]);

  useEffect(() => {
    if (!activeId && reels.length > 0) setActiveId(reels[0].id);
  }, [reels, activeId]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
            const id = entry.target.getAttribute('data-reel-id');
            if (id) setActiveId(id);
          }
        }
      },
      { root, threshold: [0.6] }
    );
    const slides = root.querySelectorAll('[data-reel-id]');
    slides.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [reels.length]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[80vh] gap-3 text-[#9494A3]">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span className="text-sm">Loading reels...</span>
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <EmptyState
          icon={<Film className="w-6 h-6" />}
          title="No reels yet"
          description="Upload a vertical video with live filters and audio tracks to kick off the Jovix Reels feed."
          ctaLabel="Create a reel"
          onCta={() => onOpenCreate('reel')}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar bg-[#050507]"
    >
      {reels.map((reel) => (
        <ReelSlide
          key={reel.id}
          reel={reel}
          active={activeId === reel.id}
          muted={muted}
          currentUserId={currentUserId}
          followStatus={followsMap.get(reel.user_id)}
          onToggleMute={() => setMuted((m) => !m)}
          onOpenComments={() => onOpenComments(reel.id, reel.user_id)}
          onOpenShare={() => {
            const isPublic = !reel.profile?.is_private;
            const reshare: StoryReshareCard | null = isPublic
              ? {
                  kind: 'reel',
                  id: reel.id,
                  mediaUrl: reel.video_url,
                  mediaType: 'video',
                  creatorUsername: reel.profile?.username || 'user',
                  creatorAvatarUrl: reel.profile?.avatar_url,
                  caption: reel.caption,
                }
              : null;
            onOpenShare(
              `${reel.profile?.username || 'Reel'} on Jovix`,
              reel.caption || `Watch @${reel.profile?.username || 'this reel'} on Jovix`,
              reel.video_url,
              reshare,
              'video'
            );
          }}
          onOpenProfile={onOpenProfile}
          onOpenAudio={onOpenAudio}
          onReelMutated={onReelMutated}
          onDelete={() => onDeleteReel(reel)}
          onToggleFollow={() =>
            onToggleFollow(reel.user_id, Boolean(reel.profile?.is_private))
          }
          onToast={onToast}
        />
      ))}
    </div>
  );
}

function ReelSlide({
  reel,
  active,
  muted,
  currentUserId,
  followStatus,
  onToggleMute,
  onOpenComments,
  onOpenShare,
  onOpenProfile,
  onOpenAudio,
  onReelMutated,
  onDelete,
  onToggleFollow,
  onToast,
}: {
  reel: Reel;
  active: boolean;
  muted: boolean;
  currentUserId: string;
  followStatus?: FollowRow['status'];
  onToggleMute: () => void;
  onOpenComments: () => void;
  onOpenShare: () => void;
  onOpenProfile: (usernameOrId: string, byUsername?: boolean) => void;
  onOpenAudio?: (
    audioName: string,
    audioUrl?: string | null,
    meta?: { sourceReelId?: string | null; musicId?: string | null }
  ) => void;
  onReelMutated: (reelId: string, patch: Partial<Reel>) => void;
  onDelete: () => Promise<void>;
  onToggleFollow: () => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [heartAnim, setHeartAnim] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const videoSrc = safeMediaUrl(reel.video_url);
  const musicSrc = safeMediaUrl(reel.music_url);
  const filterClass = getFilterClass(reel.filter_name);
  const liked = Boolean(reel.is_liked);
  const saved = Boolean(reel.is_saved);
  const isOwn = reel.user_id === currentUserId;

  useEffect(() => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (v) {
      v.muted = muted || Boolean(musicSrc);
      if (active) v.play().catch(() => {});
      else v.pause();
    }
    if (a && musicSrc) {
      a.muted = muted;
      if (active) a.play().catch(() => {});
      else a.pause();
    }
  }, [active, muted, musicSrc]);

  const toggleLike = async () => {
    const nextLiked = !liked;
    const nextCount = Math.max(0, (reel.likes_count || 0) + (nextLiked ? 1 : -1));
    onReelMutated(reel.id, { is_liked: nextLiked, likes_count: nextCount });
    if (nextLiked) {
      setHeartAnim(true);
      window.setTimeout(() => setHeartAnim(false), 780);
    }
    try {
      if (nextLiked) {
        const { error } = await supabase.from('likes').insert({
          user_id: currentUserId,
          reel_id: reel.id,
        });
        if (error) throw error;
        if (!isOwn) {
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
      onReelMutated(reel.id, { is_liked: liked, likes_count: reel.likes_count || 0 });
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
    <div
      data-reel-id={reel.id}
      className="h-full w-full snap-start flex items-center justify-center lg:py-4"
    >
      <div className="relative w-full h-full lg:w-[410px] lg:rounded-3xl overflow-hidden bg-[#0F0F13] lg:border lg:border-[#24242E]">
        {musicSrc && <audio ref={audioRef} src={musicSrc} loop muted={muted} />}

        {videoSrc ? (
          <video
            ref={videoRef}
            src={videoSrc}
            playsInline
            loop
            muted={muted || Boolean(musicSrc)}
            onClick={onToggleMute}
            className={`w-full h-full object-cover cursor-pointer ${filterClass}`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm text-[#9494A3]">
            Video unavailable
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />

        {/* Top-right mute + owner menu */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer"
            aria-label={muted ? 'Unmute reel' : 'Mute reel'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {isOwn && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer"
                aria-label="Reel options"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-12 z-30 min-w-[148px] bg-[#16161E] border border-[#2C2C38] rounded-xl shadow-2xl overflow-hidden">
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
            </div>
          )}
        </div>

        {heartAnim && (
          <Heart className="absolute left-1/2 top-1/2 w-24 h-24 fill-[#EC4899] text-[#EC4899] pointer-events-none animate-heart-pop" />
        )}

        {/* Right vertical action rail */}
        <div className="absolute right-3 bottom-4 pb-[max(12px,env(safe-area-inset-bottom))] flex flex-col items-center gap-4 z-10">
          <button
            type="button"
            onClick={toggleLike}
            className="flex flex-col items-center gap-1 text-white cursor-pointer"
            aria-label="Like reel"
          >
            <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center">
              <Heart
                className={`w-6 h-6 transition-transform active:scale-90 ${
                  liked ? 'fill-[#EC4899] text-[#EC4899]' : 'text-white'
                }`}
              />
            </span>
            <span className="text-xs font-semibold tabular-nums">
              {formatCount(reel.likes_count)}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenComments}
            className="flex flex-col items-center gap-1 text-white cursor-pointer"
            aria-label="Comment on reel"
          >
            <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center">
              <MessageCircle className="w-6 h-6" />
            </span>
            <span className="text-xs font-semibold tabular-nums">
              {formatCount(reel.comments_count)}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenShare}
            className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer"
            aria-label="Share reel"
          >
            <Send className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={toggleSave}
            className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer"
            aria-label="Save reel"
          >
            <Bookmark className={`w-5 h-5 ${saved ? 'fill-white text-white' : 'text-white'}`} />
          </button>

          {/* Rotating audio disc — opens Audio Page */}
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
            className={`w-10 h-10 rounded-full jovix-gradient p-[2.5px] cursor-pointer transition-transform active:scale-95 ${
              active ? 'animate-spin-slow' : ''
            }`}
            aria-label={`Open audio ${reel.music_title || reel.song_name || reel.audio_name || 'Original audio'}`}
            title={`View audio: ${reel.music_title || reel.song_name || reel.audio_name || 'Original audio'}`}
          >
            <div className="w-full h-full rounded-full bg-[#0A0A0E] flex items-center justify-center">
              <Music className="w-4 h-4 text-white" />
            </div>
          </button>
        </div>

        {/* Bottom left creator info & caption */}
        <div className="absolute left-4 right-20 bottom-4 pb-[max(12px,env(safe-area-inset-bottom))] z-10 space-y-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenProfile(reel.user_id, false)}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            >
              <Avatar
                src={reel.profile?.avatar_url}
                username={reel.profile?.username || 'user'}
                size={36}
                ring
              />
              <span className="text-sm font-bold text-white truncate">
                {reel.profile?.username || 'user'}
              </span>
            </button>
            {!isOwn && (
              <button
                type="button"
                onClick={onToggleFollow}
                className={`px-3 py-1 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                  followStatus
                    ? 'bg-white/20 text-white border border-white/30'
                    : 'jovix-gradient text-white'
                }`}
              >
                {followStatus === 'accepted'
                  ? 'Following'
                  : followStatus === 'pending'
                  ? 'Requested'
                  : 'Follow'}
              </button>
            )}
          </div>

          {reel.caption && (
            <p className="text-sm text-white/95 line-clamp-3 leading-snug">
              <MentionText
                text={reel.caption}
                onMentionClick={(u) => onOpenProfile(u, true)}
              />
            </p>
          )}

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
            className="inline-flex items-center gap-1.5 text-xs text-white/90 hover:text-white max-w-full px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-sm border border-white/15 cursor-pointer overflow-hidden"
            aria-label={`Open audio page for ${reel.music_title || reel.song_name || reel.audio_name || 'Original audio'}`}
          >
            <Music className="w-3.5 h-3.5 shrink-0 text-[#FACC15]" />
            <div className="overflow-hidden max-w-[190px]">
              {(reel.audio_name || 'Original audio').length > 22 ? (
                <div className="flex items-center whitespace-nowrap animate-audio-marquee">
                  <span className="pr-8">{reel.audio_name || 'Original audio'}</span>
                  <span className="pr-8" aria-hidden="true">
                    {reel.audio_name || 'Original audio'}
                  </span>
                </div>
              ) : (
                <span className="truncate block">{reel.audio_name || 'Original audio'}</span>
              )}
            </div>
          </button>
        </div>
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
    </div>
  );
}
