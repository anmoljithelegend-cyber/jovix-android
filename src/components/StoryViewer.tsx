import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Heart,
  MessageCircle,
  Send,
  Volume2,
  VolumeX,
  Music,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Link2,
  Timer,
  MoreVertical,
  Trash2,
  Film,
  Loader2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  getFilterClass,
  getStoryFontClass,
  parseStoryOverlays,
  safeExternalUrl,
  safeMediaUrl,
  timeAgo,
  formatError,
} from '../lib/helpers';
import type { Profile, Story, StoryGroup } from '../types/database';
import { Avatar } from './JovixPrimitives';

interface StoryViewerProps {
  groups: StoryGroup[];
  initialGroupIndex: number;
  currentUserId: string;
  onClose: () => void;
  onOpenComments: (storyId: string, ownerId: string) => void;
  onOpenShare: (title: string, text: string, url?: string) => void;
  onMentionClick: (username: string) => void;
  onStoryLikeChange: (storyId: string, liked: boolean, count: number) => void;
  onOpenReel?: (reelId: string) => void;
  onOpenPost?: (postId: string) => void;
  onDeleteStory?: (story: Story, isReshare: boolean) => Promise<void>;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

const STORY_DURATION_MS = 6500;

export function StoryViewer({
  groups,
  initialGroupIndex,
  currentUserId,
  onClose,
  onOpenComments,
  onOpenShare,
  onMentionClick,
  onStoryLikeChange,
  onOpenReel,
  onOpenPost,
  onDeleteStory,
  onToast,
}: StoryViewerProps) {
  const [groupIdx, setGroupIdx] = useState(initialGroupIndex);
  const [storyIdx, setStoryIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [likeAnim, setLikeAnim] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const currentGroup = groups[groupIdx];
  const currentStory = currentGroup?.stories[storyIdx];
  const owner: Profile | undefined = currentGroup?.profile;

  const goNext = () => {
    if (!currentGroup) return onClose();
    if (storyIdx + 1 < currentGroup.stories.length) {
      setStoryIdx((s) => s + 1);
      setProgress(0);
    } else if (groupIdx + 1 < groups.length) {
      setGroupIdx((g) => g + 1);
      setStoryIdx(0);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const goPrev = () => {
    if (storyIdx > 0) {
      setStoryIdx((s) => s - 1);
      setProgress(0);
    } else if (groupIdx > 0) {
      const prevGroup = groups[groupIdx - 1];
      setGroupIdx((g) => g - 1);
      setStoryIdx(Math.max(0, prevGroup.stories.length - 1));
      setProgress(0);
    }
  };

  // Timer progress
  useEffect(() => {
    if (!currentStory || paused) return;
    if (currentStory.media_type === 'video') return; // driven by video timeupdate
    const stepMs = 80;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + (stepMs / STORY_DURATION_MS) * 100;
        if (next >= 100) {
          goNext();
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupIdx, storyIdx, paused, currentStory?.id, currentStory?.media_type]);

  // Background audio playback
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = muted;
    if (paused) {
      audio.pause();
    } else if (safeMediaUrl(currentStory?.music_url)) {
      audio.play().catch(() => {});
    }
  }, [paused, muted, currentStory?.music_url, currentStory?.id]);

  // Video play/pause sync
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
    if (paused) video.pause();
    else video.play().catch(() => {});
  }, [paused, muted, currentStory?.id]);

  // Escape key handler
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupIdx, storyIdx]);

  if (!currentGroup || !currentStory || !owner) return null;

  const mediaSrc = safeMediaUrl(currentStory.media_url);
  const musicSrc = safeMediaUrl(currentStory.music_url);
  const filterClass = getFilterClass(currentStory.filter_name);
  const liked = Boolean(currentStory.is_liked);
  const likesCount = currentStory.likes_count || 0;
  const layout = parseStoryOverlays(currentStory);
  const musicMode = layout?.musicMode || 'sticker';
  const musicStickerStyle = layout?.musicStickerStyle || (musicMode === 'vinyl_only' ? 'vinyl_only' : musicMode === 'hidden' ? 'hidden' : 'cover_card');
  const musicStartSec = layout?.musicStartSec ?? 0;
  const musicDurationSec = layout?.musicDurationSec ?? 30;
  const isVinylOnly = musicMode === 'vinyl_only' || musicStickerStyle === 'vinyl_only';
  const trackParts = (currentStory.music_name || '').split(' - ');
  const trackTitle = trackParts[0] || currentStory.music_name || '';
  const trackArtist = trackParts.length > 1 ? trackParts.slice(1).join(' - ') : 'Original audio';
  const sharedItem = layout?.sharedItem || null;
  const isOwnStory = owner.id === currentUserId;

  const toggleLike = async () => {
    const nextLiked = !liked;
    const nextCount = Math.max(0, likesCount + (nextLiked ? 1 : -1));
    onStoryLikeChange(currentStory.id, nextLiked, nextCount);
    if (nextLiked) {
      setLikeAnim(true);
      window.setTimeout(() => setLikeAnim(false), 780);
    }
    try {
      if (nextLiked) {
        const { error } = await supabase.from('likes').insert({
          user_id: currentUserId,
          story_id: currentStory.id,
        });
        if (error) throw error;
        if (owner.id !== currentUserId) {
          await supabase.from('notifications').insert({
            user_id: owner.id,
            actor_id: currentUserId,
            type: 'like',
            is_read: false,
          });
        }
      } else {
        const { error } = await supabase
          .from('likes')
          .delete()
          .eq('user_id', currentUserId)
          .eq('story_id', currentStory.id);
        if (error) throw error;
      }
    } catch (err) {
      onStoryLikeChange(currentStory.id, liked, likesCount);
      onToast(formatError(err), 'error');
    }
  };

  const sendQuickReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = replyDraft.trim();
    if (!content || sendingReply) return;
    setSendingReply(true);
    try {
      if (owner.id !== currentUserId) {
        await supabase.from('messages').insert({
          sender_id: currentUserId,
          receiver_id: owner.id,
          content: `Replied to your story: ${content}`,
          is_read: false,
        });
      }
      await supabase.from('comments').insert({
        user_id: currentUserId,
        story_id: currentStory.id,
        content,
      });
      setReplyDraft('');
      onToast(owner.id === currentUserId ? 'Reply saved' : `Sent to @${owner.username}`);
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] bg-[#050507] flex items-center justify-center">
      {musicSrc && (
        <audio
          ref={audioRef}
          src={musicSrc}
          autoPlay
          muted={muted}
          onLoadedMetadata={(e) => {
            if (musicStartSec > 0 && Number.isFinite(e.currentTarget.duration)) {
              e.currentTarget.currentTime = Math.min(musicStartSec, e.currentTarget.duration);
            }
          }}
          onTimeUpdate={(e) => {
            const a = e.currentTarget;
            if (a.currentTime >= musicStartSec + musicDurationSec) {
              a.currentTime = musicStartSec;
            }
          }}
        />
      )}

      {/* Desktop prev/next side controls */}
      {groupIdx > 0 && (
        <button
          type="button"
          onClick={goPrev}
          className="hidden lg:flex absolute left-8 w-11 h-11 rounded-full bg-[#18181F] border border-[#2C2C38] items-center justify-center text-[#F5F5F7] hover:bg-[#24242E] cursor-pointer"
          aria-label="Previous story"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}
      {groupIdx + 1 < groups.length && (
        <button
          type="button"
          onClick={goNext}
          className="hidden lg:flex absolute right-8 w-11 h-11 rounded-full bg-[#18181F] border border-[#2C2C38] items-center justify-center text-[#F5F5F7] hover:bg-[#24242E] cursor-pointer"
          aria-label="Next story"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}

      <div
        className="relative w-full h-full lg:w-[420px] lg:h-[min(88vh,780px)] lg:rounded-3xl overflow-hidden bg-[#0F0F13] lg:border lg:border-[#24242E] select-none flex flex-col"
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
        {/* Media layer */}
        <div className="absolute inset-0 bg-black">
          {sharedItem ? (
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#0E0E15]">
              {safeMediaUrl(sharedItem.mediaUrl) && sharedItem.mediaType === 'image' && (
                <img
                  src={safeMediaUrl(sharedItem.mediaUrl) || undefined}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-45"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-br from-[#FF6B2B]/20 via-[#0E0E15]/60 to-[#8B5CF6]/25" />
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                  if (sharedItem.kind === 'reel') {
                    onOpenReel?.(sharedItem.id);
                  } else {
                    onOpenPost?.(sharedItem.id);
                  }
                }}
                className="relative z-30 pointer-events-auto w-[74%] max-w-[300px] rounded-2xl overflow-hidden bg-[#14141C] border border-white/20 shadow-[0_24px_70px_rgba(0,0,0,0.65)] text-left cursor-pointer active:scale-[0.98] transition-transform"
                aria-label={`Open ${sharedItem.kind} by @${sharedItem.creatorUsername}`}
              >
                <div className="relative aspect-[4/5] bg-black overflow-hidden">
                  {safeMediaUrl(sharedItem.mediaUrl) && sharedItem.mediaType === 'video' ? (
                    <video
                      ref={videoRef}
                      key={currentStory.id}
                      src={safeMediaUrl(sharedItem.mediaUrl) || undefined}
                      playsInline
                      autoPlay
                      loop
                      muted={muted}
                      className={`w-full h-full object-cover ${filterClass}`}
                      onTimeUpdate={(e) => {
                        const v = e.currentTarget;
                        if (v.duration > 0) {
                          setProgress((v.currentTime / v.duration) * 100);
                        }
                      }}
                    />
                  ) : safeMediaUrl(sharedItem.mediaUrl) ? (
                    <img
                      src={safeMediaUrl(sharedItem.mediaUrl) || undefined}
                      alt={sharedItem.creatorUsername}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover ${filterClass}`}
                    />
                  ) : null}
                  <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15">
                    <Avatar
                      src={sharedItem.creatorAvatarUrl}
                      username={sharedItem.creatorUsername}
                      size={18}
                    />
                    <span className="text-[11px] font-bold text-white">
                      @{sharedItem.creatorUsername}
                    </span>
                  </div>
                  {sharedItem.kind === 'reel' && (
                    <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white">
                      <Film className="w-3.5 h-3.5 text-[#EC4899]" />
                    </div>
                  )}
                </div>
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-[#E4E4EC] truncate">
                    {sharedItem.caption || `View ${sharedItem.kind}`}
                  </p>
                  <span className="text-[10px] font-bold text-[#EC4899] shrink-0">
                    Open {sharedItem.kind}
                  </span>
                </div>
              </button>
            </div>
          ) : isVinylOnly ? (
            /* Music-only story: blurred album-art gradient backdrop + spinning vinyl disc */
            <div className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#1B1026] via-[#2B1328] to-[#0A0912]">
              <div className="absolute -top-20 -left-16 w-72 h-72 rounded-full bg-[#FF6B2B]/30 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -right-12 w-80 h-80 rounded-full bg-[#8B5CF6]/35 blur-3xl pointer-events-none" />
              <div className="absolute inset-0 bg-[#EC4899]/10 backdrop-blur-2xl pointer-events-none" />
              <div className="relative z-10 flex flex-col items-center px-8 text-center">
                <div
                  className={`w-52 h-52 rounded-full bg-[#09090D] border-[6px] border-white/10 shadow-[0_24px_80px_rgba(236,72,153,0.35)] flex items-center justify-center ${
                    paused ? '' : 'animate-spin-slow'
                  }`}
                >
                  <div className="w-40 h-40 rounded-full border border-white/10 flex items-center justify-center">
                    <div className="w-28 h-28 rounded-full border border-white/10 flex items-center justify-center">
                      <div className="w-16 h-16 rounded-full jovix-gradient flex items-center justify-center shadow-inner">
                        <div className="w-4 h-4 rounded-full bg-[#09090D]" />
                      </div>
                    </div>
                  </div>
                </div>
                {trackTitle && (
                  <p className="mt-6 text-lg font-extrabold text-white drop-shadow">{trackTitle}</p>
                )}
                {trackTitle && <p className="text-xs text-white/75 mt-1">{trackArtist}</p>}
              </div>
            </div>
          ) : mediaSrc && currentStory.media_type === 'video' ? (
            <video
              ref={videoRef}
              key={currentStory.id}
              src={mediaSrc}
              playsInline
              autoPlay
              muted={muted}
              className={`w-full h-full object-cover ${filterClass}`}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.duration > 0) {
                  setProgress((v.currentTime / v.duration) * 100);
                }
              }}
              onEnded={goNext}
            />
          ) : mediaSrc ? (
            <img
              src={mediaSrc}
              alt={currentStory.text_overlay || `${owner.username} story`}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${filterClass}`}
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/75 pointer-events-none" />
        </div>

        {/* Left / Right tap zones */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goPrev();
          }}
          className="absolute left-0 top-20 bottom-24 w-1/3 z-10 cursor-pointer"
          aria-label="Previous story"
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goNext();
          }}
          className="absolute right-0 top-20 bottom-24 w-2/3 z-10 cursor-pointer"
          aria-label="Next story"
        />

        {/* Heart burst animation */}
        {likeAnim && (
          <Heart className="absolute left-1/2 top-1/2 w-24 h-24 fill-[#EC4899] text-[#EC4899] z-30 pointer-events-none animate-heart-pop" />
        )}

        {/* Top header + progress bars */}
        <div className="relative z-20 px-3.5 pt-3.5 pt-safe">
          <div className="flex gap-1 mb-3">
            {currentGroup.stories.map((s, idx) => (
              <div key={s.id} className="h-[2.5px] flex-1 bg-white/30 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white transition-none"
                  style={{
                    width: idx < storyIdx ? '100%' : idx === storyIdx ? `${progress}%` : '0%',
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar src={owner.avatar_url} username={owner.username} size={34} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose();
                      onMentionClick(owner.username);
                    }}
                    className="text-sm font-semibold text-white truncate cursor-pointer"
                  >
                    {owner.username}
                  </button>
                  <span className="text-xs text-white/70">{timeAgo(currentStory.created_at)}</span>
                </div>
                {((currentStory.music_name && musicMode === 'sticker') ||
                  (currentStory.location && !layout?.location)) && (
                  <div className="flex items-center gap-2 text-[11px] text-white/85 truncate">
                    {currentStory.music_name && musicMode === 'sticker' && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <Music className="w-3 h-3 shrink-0" />
                        {currentStory.music_name}
                      </span>
                    )}
                    {currentStory.location && !layout?.location && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        {currentStory.location}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0 relative">
              {(musicSrc || currentStory.media_type === 'video') && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMuted((m) => !m);
                  }}
                  className="w-9 h-9 rounded-full bg-black/35 flex items-center justify-center text-white cursor-pointer"
                  aria-label={muted ? 'Unmute' : 'Mute'}
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              )}
              {isOwnStory && onDeleteStory && (
                <div className="relative">
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = !menuOpen;
                      setMenuOpen(next);
                      setPaused(next);
                    }}
                    className="w-9 h-9 rounded-full bg-black/35 flex items-center justify-center text-white cursor-pointer"
                    aria-label="Story options"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                  {menuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpen(false);
                          setPaused(false);
                        }}
                      />
                      <div
                        className="absolute right-0 top-11 z-40 min-w-[148px] bg-[#16161E] border border-[#2C2C38] rounded-xl shadow-2xl overflow-hidden"
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpen(false);
                            setPaused(true);
                            setConfirmDeleteOpen(true);
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-red-400 hover:bg-red-500/10 flex items-center gap-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete story</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className="w-9 h-9 rounded-full bg-black/35 flex items-center justify-center text-white cursor-pointer"
                aria-label="Close story viewer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Positioned Overlays rendered at exact saved X/Y coordinates */}
        <div className="absolute inset-0 z-20 pointer-events-none">
          {/* Text Overlay */}
          {currentStory.text_overlay && (
            <div
              style={{
                left: `${layout?.text?.x ?? 50}%`,
                top: `${layout?.text?.y ?? 40}%`,
                transform: `translate(-50%, -50%) scale(${layout?.text?.scale ?? 1})`,
              }}
              className="absolute max-w-[85%]"
            >
              <p
                style={{
                  color: layout?.text?.color || '#FFFFFF',
                  textAlign: layout?.text?.align || 'center',
                  fontSize: layout?.text?.size ? `${layout.text.size}px` : undefined,
                  backgroundColor:
                    layout?.text?.bg === false ? 'transparent' : 'rgba(0,0,0,0.48)',
                }}
                className={`${getStoryFontClass(layout?.text?.fontStyle)} font-bold px-4 py-2 rounded-2xl leading-snug break-words backdrop-blur-sm text-xl`}
              >
                {currentStory.text_overlay}
              </p>
            </div>
          )}

          {/* Placed Stickers (with exact X/Y positions) */}
          {layout?.placedStickers && layout.placedStickers.length > 0 ? (
            layout.placedStickers.map((st) => {
              const linkUrl = st.kind === 'link' ? safeExternalUrl(st.label) : null;
              return (
                <div
                  key={st.id}
                  style={{
                    left: `${st.x}%`,
                    top: `${st.y}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="absolute select-none"
                >
                  {st.kind === 'emoji' && (
                    <span className="text-5xl drop-shadow-xl">{st.label}</span>
                  )}
                  {st.kind === 'gif_pack' && (
                    <span className="inline-block px-3.5 py-1.5 rounded-xl jovix-gradient text-white text-xs font-black tracking-wider shadow-2xl">
                      {st.label}
                    </span>
                  )}
                  {st.kind === 'hashtag' && (
                    <span className="inline-block px-3.5 py-1.5 rounded-xl bg-white text-[#EC4899] text-sm font-extrabold shadow-2xl">
                      {st.label}
                    </span>
                  )}
                  {st.kind === 'link' && (
                    linkUrl ? (
                      <a
                        href={linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="pointer-events-auto bg-white text-black px-3.5 py-2 rounded-xl shadow-2xl inline-flex items-center gap-1.5 text-xs font-extrabold"
                      >
                        <Link2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span className="max-w-[170px] truncate">{st.label}</span>
                      </a>
                    ) : (
                      <div className="bg-white text-black px-3.5 py-2 rounded-xl shadow-2xl inline-flex items-center gap-1.5 text-xs font-extrabold">
                        <Link2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span className="max-w-[170px] truncate">{st.label}</span>
                      </div>
                    )
                  )}
                  {st.kind === 'frames' && (
                    <div className="w-40 bg-white p-2 pb-6 rounded-md shadow-2xl text-black">
                      <div className="aspect-square rounded-sm bg-black/15 flex items-center justify-center text-[10px] font-semibold uppercase tracking-wider text-black/60">
                        {st.label}
                      </div>
                      {st.sublabel && (
                        <p className="text-[10px] font-mono text-black/60 mt-1.5 text-center">{st.sublabel}</p>
                      )}
                    </div>
                  )}
                  {st.kind === 'add_yours' && (
                    <div className="bg-white text-black px-3.5 py-2.5 rounded-2xl shadow-2xl min-w-[160px] text-center">
                      {st.sublabel && (
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#8B5CF6]">{st.sublabel}</p>
                      )}
                      <p className="text-sm font-bold mt-0.5">{st.label}</p>
                    </div>
                  )}
                  {st.kind === 'questions' && (
                    <div className="bg-white text-black rounded-2xl overflow-hidden shadow-2xl w-48">
                      <div className="jovix-gradient px-3 py-2 text-[11px] font-bold text-white text-center">
                        {st.label}
                      </div>
                      <div className="px-3 py-2.5 text-[11px] text-zinc-500 text-center bg-zinc-100">
                        Reply below...
                      </div>
                    </div>
                  )}
                  {st.kind === 'poll' && (
                    <div className="bg-white text-black rounded-2xl overflow-hidden shadow-2xl w-48 p-2.5 space-y-1.5">
                      <p className="text-xs font-extrabold text-center">{st.label}</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        <span className="h-8 rounded-lg bg-zinc-100 text-zinc-900 text-[11px] font-extrabold uppercase flex items-center justify-center">
                          Yes
                        </span>
                        <span className="h-8 rounded-lg bg-zinc-100 text-zinc-900 text-[11px] font-extrabold uppercase flex items-center justify-center">
                          No
                        </span>
                      </div>
                    </div>
                  )}
                  {st.kind === 'countdown' && (
                    <div className="bg-[#18181F]/95 border border-white/25 px-3.5 py-2.5 rounded-2xl shadow-2xl text-center min-w-[155px]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#FF6B2B] flex items-center justify-center gap-1">
                        <Timer className="w-3 h-3" />
                        Countdown
                      </p>
                      <p className="text-sm font-extrabold text-white mt-0.5">{st.label}</p>
                      {st.sublabel && <p className="text-[10px] text-[#9494A3]">{st.sublabel}</p>}
                    </div>
                  )}
                </div>
              );
            })
          ) : currentStory.sticker_text ? (
            <div
              style={{
                left: `${layout?.sticker?.x ?? 50}%`,
                top: `${layout?.sticker?.y ?? 60}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute"
            >
              <span className="text-base font-bold text-white jovix-gradient px-4 py-1.5 rounded-xl shadow-lg inline-block -rotate-2">
                {currentStory.sticker_text}
              </span>
            </div>
          ) : null}

          {/* Compact Music Sticker — renders Cover Card or Text Badge at saved X/Y coordinates */}
          {!isVinylOnly && currentStory.music_name && musicMode === 'sticker' && musicStickerStyle !== 'hidden' && (
            <div
              style={{
                left: `${layout?.music?.x ?? 50}%`,
                top: `${layout?.music?.y ?? 74}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute"
            >
              {musicStickerStyle === 'text_badge' ? (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/25 text-white shadow-2xl max-w-[260px]">
                  <Music className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                  <span className="text-xs font-bold truncate">{trackTitle}</span>
                  <span className="text-[10px] text-white/70 truncate">· {trackArtist}</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 bg-white text-black px-3 py-2 rounded-2xl shadow-2xl max-w-[230px]">
                  <span className="w-8 h-8 rounded-lg jovix-gradient flex items-center justify-center text-white shrink-0">
                    <Music className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold leading-tight truncate">{trackTitle}</p>
                    <p className="text-[10px] text-zinc-600 truncate">{trackArtist}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Location Chip at saved X/Y coordinates */}
          {currentStory.location && (
            <div
              style={{
                left: `${layout?.location?.x ?? 30}%`,
                top: `${layout?.location?.y ?? 82}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute inline-flex items-center gap-1.5 bg-white text-black px-3 py-1.5 rounded-xl text-xs font-extrabold shadow-xl"
            >
              <MapPin className="w-3.5 h-3.5 text-[#EC4899] shrink-0" />
              <span className="max-w-[160px] truncate">{currentStory.location}</span>
            </div>
          )}

          {/* Clickable Mentions at saved X/Y coordinates */}
          {currentStory.mentions && currentStory.mentions.length > 0 && (
            <div
              style={{
                left: `${layout?.mention?.x ?? 70}%`,
                top: `${layout?.mention?.y ?? 82}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute flex flex-wrap justify-center gap-1.5 pointer-events-auto max-w-[75%]"
            >
              {currentStory.mentions.map((uname) => (
                <button
                  key={uname}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                    onMentionClick(uname.replace(/^@/, ''));
                  }}
                  className="text-xs font-semibold text-white bg-black/55 backdrop-blur-sm border border-white/25 px-3 py-1.5 rounded-lg hover:bg-black/75 cursor-pointer"
                >
                  @{uname.replace(/^@/, '')}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bottom action bar: Quick reply + Like + Comment + Share */}
        <div
          className="relative z-20 px-3.5 pb-4 pt-2 pb-safe flex items-center gap-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <form onSubmit={sendQuickReply} className="flex-1 flex items-center gap-2">
            <input
              type="text"
              value={replyDraft}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
              onChange={(e) => setReplyDraft(e.target.value)}
              placeholder={`Reply to ${owner.username}...`}
              className="flex-1 h-11 px-4 rounded-full bg-black/45 backdrop-blur-sm border border-white/25 text-sm text-white placeholder:text-white/65 focus:outline-none focus:border-white/60"
            />
            {replyDraft.trim() && (
              <button
                type="submit"
                disabled={sendingReply}
                className="w-10 h-10 rounded-full jovix-gradient text-white flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Send reply"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={toggleLike}
            className="w-11 h-11 rounded-full bg-black/35 flex flex-col items-center justify-center text-white cursor-pointer shrink-0"
            aria-label="Like story"
          >
            <Heart
              className={`w-5 h-5 transition-transform active:scale-90 ${
                liked ? 'fill-[#EC4899] text-[#EC4899]' : 'text-white'
              }`}
            />
            {likesCount > 0 && (
              <span className="text-[10px] leading-none mt-0.5 tabular-nums">{likesCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setPaused(true);
              onOpenComments(currentStory.id, owner.id);
            }}
            className="w-11 h-11 rounded-full bg-black/35 flex items-center justify-center text-white cursor-pointer shrink-0"
            aria-label="Story comments"
          >
            <MessageCircle className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setPaused(true);
              onOpenShare(
                `${owner.username}'s story on Jovix`,
                currentStory.text_overlay || `Check out @${owner.username}'s story on Jovix`,
                currentStory.media_url
              );
            }}
            className="w-11 h-11 rounded-full bg-black/35 flex items-center justify-center text-white cursor-pointer shrink-0"
            aria-label="Share story"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>

        {confirmDeleteOpen && onDeleteStory && (
          <div
            className="absolute inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (!deleting) {
                setConfirmDeleteOpen(false);
                setPaused(false);
              }
            }}
          >
            <div
              className="w-full max-w-xs bg-[#14141C] border border-[#2A2A36] rounded-2xl p-5 space-y-4 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[#F5F5F7]">Delete story?</h3>
                <p className="text-xs text-[#9494A3] leading-relaxed">
                  This will permanently remove this story from your active stories.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={async (e) => {
                    e.stopPropagation();
                    setDeleting(true);
                    try {
                      await onDeleteStory(currentStory, Boolean(sharedItem));
                      setConfirmDeleteOpen(false);
                      onClose();
                    } finally {
                      setDeleting(false);
                      setPaused(false);
                    }
                  }}
                  className="w-full h-10 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDeleteOpen(false);
                    setPaused(false);
                  }}
                  className="w-full h-10 rounded-xl bg-[#1F1F29] hover:bg-[#2A2A36] text-[#F5F5F7] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
