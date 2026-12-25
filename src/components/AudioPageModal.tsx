import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Music,
  Play,
  Pause,
  Heart,
  Film,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatCount, safeMediaUrl } from '../lib/helpers';
import { searchItunesSongs } from '../lib/itunesMusic';
import type { Profile, Reel } from '../types/database';
import type { MusicClipSelection } from './MusicClipPicker';

export interface AudioPageTarget {
  audioName: string;
  audioUrl?: string | null;
  musicId?: string | null;
  sourceReelId?: string | null;
}

interface AudioPageModalProps {
  audioName: string;
  audioUrl?: string | null;
  musicId?: string | null;
  sourceReelId?: string | null;
  artworkUrl?: string | null;
  allReels: Reel[];
  blockedUserIds?: Set<string>;
  onClose: () => void;
  onUseAudio: (selection: MusicClipSelection) => void;
  onOpenReel: (reelId: string) => void;
}

function parseAudioLabel(raw: string): { title: string; artist: string } {
  const clean = (raw || 'Original audio').trim();
  const idx = clean.indexOf(' - ');
  if (idx > 0) {
    return {
      title: clean.slice(0, idx).trim() || clean,
      artist: clean.slice(idx + 3).trim() || 'Original audio',
    };
  }
  return { title: clean, artist: 'Original audio' };
}

function normalizeAudioText(raw?: string | null): string {
  return (raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeAudioUrl(raw?: string | null): string {
  return (raw || '').trim().split('?')[0].toLowerCase();
}

function isGenericOriginalAudio(raw?: string | null): boolean {
  const norm = normalizeAudioText(raw);
  return !norm || norm === 'original audio' || norm === 'original sound';
}

function extractReelAudioFields(reel: Reel): {
  rawTitle: string;
  rawUrl: string;
  titleNorm: string;
  urlNorm: string;
  musicIdNorm: string;
} {
  const rawTitle = (reel.music_title || reel.song_name || reel.audio_name || '').trim();
  const rawUrl = (reel.audio_url || reel.music_url || '').trim();
  const rawId = reel.music_id ? String(reel.music_id).trim() : '';
  return {
    rawTitle,
    rawUrl,
    titleNorm: normalizeAudioText(rawTitle),
    urlNorm: normalizeAudioUrl(rawUrl),
    musicIdNorm: normalizeAudioText(rawId),
  };
}

function doesReelMatchAudio(
  reel: Reel,
  target: {
    musicIdNorm: string;
    urlNorm: string;
    titleNorm: string;
    sourceReelId?: string | null;
  }
): boolean {
  const fields = extractReelAudioFields(reel);

  // 1. Strict music_id match if selected track has a music_id
  if (target.musicIdNorm) {
    return Boolean(fields.musicIdNorm && fields.musicIdNorm === target.musicIdNorm);
  }

  // 2. Strict normalized audio_url / music_url match if selected track has a URL
  if (target.urlNorm) {
    if (fields.urlNorm) {
      return fields.urlNorm === target.urlNorm;
    }
    if (!isGenericOriginalAudio(target.titleNorm) && fields.titleNorm) {
      return fields.titleNorm === target.titleNorm;
    }
    return false;
  }

  // 3. Strict normalized exact song/music title match for non-generic tracks
  if (!isGenericOriginalAudio(target.titleNorm)) {
    return Boolean(fields.titleNorm && fields.titleNorm === target.titleNorm);
  }

  // 4. Generic "Original audio" with no URL and no music_id: show ONLY that exact reel
  if (target.sourceReelId) {
    return reel.id === target.sourceReelId;
  }

  return false;
}

export function AudioPageModal({
  audioName,
  audioUrl,
  musicId,
  sourceReelId,
  artworkUrl,
  allReels,
  blockedUserIds,
  onClose,
  onUseAudio,
  onOpenReel,
}: AudioPageModalProps) {
  const exactAudioName = (audioName || 'Original audio').trim() || 'Original audio';
  const exactAudioUrl = (audioUrl || '').trim() || null;
  const { title, artist } = useMemo(() => parseAudioLabel(exactAudioName), [exactAudioName]);

  const targetMatch = useMemo(
    () => ({
      titleNorm: normalizeAudioText(exactAudioName),
      urlNorm: normalizeAudioUrl(exactAudioUrl),
      musicIdNorm: normalizeAudioText(musicId),
      sourceReelId: sourceReelId || null,
    }),
    [exactAudioName, exactAudioUrl, musicId, sourceReelId]
  );

  const [fetchedReels, setFetchedReels] = useState<Reel[] | null>(null);
  const [loadingReels, setLoadingReels] = useState(false);
  const [resolvedArtwork, setResolvedArtwork] = useState<string | null>(safeMediaUrl(artworkUrl));
  const [resolvedAudioUrl, setResolvedAudioUrl] = useState<string | null>(safeMediaUrl(exactAudioUrl));
  const [loadingArt, setLoadingArt] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Strict local match immediately available while Supabase query confirms fresh results
  const localMatchingReels = useMemo(() => {
    return allReels.filter(
      (r) => !blockedUserIds?.has(r.user_id) && doesReelMatchAudio(r, targetMatch)
    );
  }, [allReels, blockedUserIds, targetMatch]);

  // Query Supabase strictly for reels using this exact track (zero fallback to all reels)
  useEffect(() => {
    let active = true;
    const loadExactReels = async () => {
      setLoadingReels(true);
      try {
        let query = supabase
          .from('reels')
          .select('*')
          .order('created_at', { ascending: false });

        const escapeLike = (val: string) => val.replace(/[\\%_]/g, '\\$&');
        if (targetMatch.urlNorm && exactAudioUrl) {
          const cleanBaseUrl = exactAudioUrl.split('?')[0];
          query = query.ilike('music_url', `${escapeLike(cleanBaseUrl)}%`);
        } else if (!isGenericOriginalAudio(targetMatch.titleNorm)) {
          query = query.ilike('audio_name', escapeLike(exactAudioName));
        } else if (targetMatch.sourceReelId) {
          query = query.eq('id', targetMatch.sourceReelId);
        } else {
          if (active) {
            setFetchedReels([]);
            setLoadingReels(false);
          }
          return;
        }

        const { data, error } = await query;
        if (!active || error || !data) return;

        const existingMap = new Map(allReels.map((r) => [r.id, r]));
        const rawRows = (data as Reel[]).filter(
          (r) => !blockedUserIds?.has(r.user_id) && doesReelMatchAudio(r, targetMatch)
        );

        const missingProfileIds = Array.from(
          new Set(
            rawRows
              .filter((r) => !existingMap.get(r.id)?.profile)
              .map((r) => r.user_id)
          )
        );
        const profileMap = new Map<string, Profile>();
        if (missingProfileIds.length > 0) {
          const { data: profs } = await supabase
            .from('profiles')
            .select('*')
            .in('id', missingProfileIds);
          ((profs || []) as Profile[]).forEach((p) => profileMap.set(p.id, p));
        }

        const hydrated = rawRows.map((row) => {
          const existing = existingMap.get(row.id);
          return {
            ...row,
            profile: existing?.profile || profileMap.get(row.user_id),
            likes_count: existing?.likes_count ?? row.likes_count ?? 0,
            comments_count: existing?.comments_count ?? row.comments_count ?? 0,
            is_liked: existing?.is_liked ?? row.is_liked ?? false,
            is_saved: existing?.is_saved ?? row.is_saved ?? false,
          };
        });

        if (active) setFetchedReels(hydrated);
      } catch {
        // Keep strictly filtered localMatchingReels on transient error
      } finally {
        if (active) setLoadingReels(false);
      }
    };

    loadExactReels();
    return () => {
      active = false;
    };
  }, [exactAudioName, exactAudioUrl, targetMatch, allReels, blockedUserIds]);

  const matchingReels = useMemo(() => {
    const source = fetchedReels !== null ? fetchedReels : localMatchingReels;
    // Always re-apply strict filter so zero unrelated reels can ever appear
    return source.filter(
      (r) => !blockedUserIds?.has(r.user_id) && doesReelMatchAudio(r, targetMatch)
    );
  }, [fetchedReels, localMatchingReels, blockedUserIds, targetMatch]);

  // Resolve cover artwork & playable preview from matching reel or iTunes when missing
  useEffect(() => {
    let active = true;
    if (!resolvedAudioUrl) {
      const fromReel = matchingReels.find((r) => safeMediaUrl(r.audio_url || r.music_url));
      const matchedUrl = safeMediaUrl(fromReel?.audio_url || fromReel?.music_url);
      if (matchedUrl) setResolvedAudioUrl(matchedUrl);
    }

    if (resolvedArtwork) return;
    if (isGenericOriginalAudio(title)) return;

    const controller = new AbortController();
    setLoadingArt(true);
    const query = artist && artist !== 'Original audio' ? `${title} ${artist}` : title;
    searchItunesSongs(query, 5, controller.signal)
      .then((tracks) => {
        if (!active || tracks.length === 0) return;
        const first = tracks[0];
        if (first.artworkUrl) setResolvedArtwork(first.artworkUrl);
        if (!resolvedAudioUrl && first.previewUrl) setResolvedAudioUrl(first.previewUrl);
      })
      .catch(() => {
        // Non-fatal: falls back to gradient disc cover
      })
      .finally(() => {
        if (active) setLoadingArt(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [title, artist, matchingReels, resolvedArtwork, resolvedAudioUrl]);

  // Stop audio preview & listen for Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const audioEl = audioRef.current;
    return () => {
      window.removeEventListener('keydown', onKey);
      if (audioEl) {
        audioEl.pause();
      }
    };
  }, [onClose]);

  const togglePreview = () => {
    const el = audioRef.current;
    if (!el || !resolvedAudioUrl) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleUseAudio = () => {
    if (audioRef.current) audioRef.current.pause();
    const matchedSourceUrl = matchingReels.find((r) => safeMediaUrl(r.audio_url || r.music_url));
    const exactUrlToCarry =
      exactAudioUrl ||
      safeMediaUrl(matchedSourceUrl?.audio_url || matchedSourceUrl?.music_url) ||
      resolvedAudioUrl ||
      null;

    onUseAudio({
      // Preserve exact audio track label so the created reel shares the identical identifier
      musicName: exactAudioName,
      musicArtist: artist,
      musicUrl: exactUrlToCarry,
      artworkUrl: resolvedArtwork,
      audioFile: null,
      clipDuration: 30,
      startSec: 0,
      totalDuration: 30,
    });
  };

  const creatorFallbackAvatar = matchingReels[0]?.profile?.avatar_url;
  const coverSrc = resolvedArtwork || safeMediaUrl(creatorFallbackAvatar);

  return (
    <div className="fixed inset-0 z-[130] bg-[#050507] text-[#F5F5F7] flex flex-col overflow-hidden animate-slide-up">
      {resolvedAudioUrl && (
        <audio
          ref={audioRef}
          src={resolvedAudioUrl}
          loop
          onEnded={() => setIsPlaying(false)}
          onPause={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
        />
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 h-[56px] px-4 bg-[#050507]/92 backdrop-blur-md border-b border-[#1D1D26] flex items-center justify-between gap-3 pt-safe shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer"
          aria-label="Close audio page"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-sm font-bold text-[#F5F5F7] truncate">Audio</h2>
        <div className="w-10 shrink-0" />
      </header>

      {/* Scrollable Audio Page Body */}
      <div className="flex-1 overflow-y-auto pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto px-4 pt-6 pb-5 space-y-5">
          {/* Song Hero Card */}
          <div className="flex items-start gap-4">
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden shrink-0 border border-[#2C2C38] bg-[#14141D] shadow-xl">
              {coverSrc ? (
                <img
                  src={coverSrc}
                  alt={title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full jovix-gradient flex items-center justify-center">
                  <Music className="w-10 h-10 text-white" />
                </div>
              )}
              {loadingArt && !coverSrc && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-white" />
                </div>
              )}
              {resolvedAudioUrl && (
                <button
                  type="button"
                  onClick={togglePreview}
                  className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-black/70 backdrop-blur-md border border-white/25 flex items-center justify-center text-white cursor-pointer hover:bg-black/90"
                  aria-label={isPlaying ? 'Pause audio preview' : 'Play audio preview'}
                >
                  {isPlaying ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 ml-0.5 fill-white" />
                  )}
                </button>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5 pt-1">
              <h1 className="text-lg sm:text-xl font-extrabold text-white leading-tight line-clamp-2">
                {title}
              </h1>
              <p className="text-sm text-[#A5A5B4] truncate">{artist}</p>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2C2CE] pt-1">
                <Film className="w-3.5 h-3.5 text-[#EC4899]" />
                <span className="tabular-nums">
                  {formatCount(matchingReels.length)}{' '}
                  {matchingReels.length === 1 ? 'reel' : 'reels'}
                </span>
              </div>
            </div>
          </div>

          {/* Audio Preview & Use Audio CTA */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleUseAudio}
              className="flex-1 h-11 rounded-xl jovix-gradient text-white text-sm font-bold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.985] transition-all shadow-lg shadow-pink-500/20 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Use Audio</span>
            </button>

            {resolvedAudioUrl && (
              <button
                type="button"
                onClick={togglePreview}
                className="h-11 px-4 rounded-xl bg-[#18181F] border border-[#2C2C38] hover:border-[#EC4899]/50 text-xs font-semibold text-[#F5F5F7] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 text-[#EC4899]" />
                ) : (
                  <Play className="w-4 h-4 text-[#EC4899]" />
                )}
                <span>{isPlaying ? 'Pause' : 'Preview'}</span>
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Grid of Strictly Matching Reels */}
        <div className="max-w-2xl mx-auto border-t border-[#1D1D26] pt-1">
          <div className="px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#9494A3]">
              Reels with this audio
            </span>
            <span className="text-xs text-[#6E6E7F] tabular-nums inline-flex items-center gap-1.5">
              {loadingReels && <Loader2 className="w-3 h-3 animate-spin" />}
              {formatCount(matchingReels.length)}{' '}
              {matchingReels.length === 1 ? 'reel' : 'reels'}
            </span>
          </div>

          {matchingReels.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-2">
              <Music className="w-8 h-8 text-[#6E6E7F] mx-auto" />
              <p className="text-sm font-semibold text-[#F5F5F7]">No reels yet with this audio</p>
              <p className="text-xs text-[#9494A3]">
                Be the first to create a reel using this sound.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5 sm:px-4">
              {matchingReels.map((reel) => {
                const videoSrc = safeMediaUrl(reel.video_url);
                return (
                  <button
                    key={reel.id}
                    type="button"
                    onClick={() => {
                      if (audioRef.current) audioRef.current.pause();
                      onOpenReel(reel.id);
                    }}
                    className="group relative aspect-[9/14] bg-[#111118] overflow-hidden cursor-pointer text-left sm:rounded-xl"
                    aria-label={`Open reel by @${reel.profile?.username || 'user'}`}
                  >
                    {videoSrc ? (
                      <video
                        src={videoSrc}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#6E6E7F]">
                        <Film className="w-5 h-5" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[11px] font-semibold text-white">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Heart className="w-3 h-3 fill-white/80 text-white" />
                        {formatCount(reel.likes_count)}
                      </span>
                      <Film className="w-3 h-3 text-white/80" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
