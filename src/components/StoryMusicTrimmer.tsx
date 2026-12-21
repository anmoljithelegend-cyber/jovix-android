import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Music,
  Pause,
  Play,
  VolumeX,
  LayoutTemplate,
  Type,
} from 'lucide-react';
import { safeMediaUrl } from '../lib/helpers';
import type { StoryMusicStickerStyle } from '../types/database';

export interface StoryMusicTrimmerDraft {
  title: string;
  artist: string;
  url: string | null;
  artworkUrl?: string | null;
  audioFile: File | null;
  initialTotalDuration?: number;
}

export interface StoryMusicTrimmerResult {
  title: string;
  artist: string;
  url: string | null;
  artworkUrl?: string | null;
  audioFile: File | null;
  stickerStyle: StoryMusicStickerStyle;
  startSec: number;
  durationSec: 15 | 30;
}

interface StoryMusicTrimmerProps {
  draft: StoryMusicTrimmerDraft;
  hasMedia: boolean;
  mediaPreview: string | null;
  isVideo: boolean;
  mediaFxClasses: string;
  initialStyle?: StoryMusicStickerStyle;
  initialStartSec?: number;
  initialDurationSec?: 15 | 30;
  onCancel: () => void;
  onDone: (result: StoryMusicTrimmerResult) => void;
}

const WAVE_BARS = [
  28, 54, 42, 76, 58, 92, 46, 68, 86, 36, 64, 98, 52, 40, 74, 90,
  48, 62, 88, 38, 72, 56, 84, 44, 66, 94, 50, 34, 70, 86, 46, 58,
  80, 42, 92, 62, 36, 74, 56, 82, 44, 68, 90, 52, 38, 64, 78, 48,
];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function StoryMusicTrimmer({
  draft,
  hasMedia,
  mediaPreview,
  isVideo,
  mediaFxClasses,
  initialStyle,
  initialStartSec = 0,
  initialDurationSec = 15,
  onCancel,
  onDone,
}: StoryMusicTrimmerProps) {
  const defaultStyle: StoryMusicStickerStyle = useMemo(() => {
    if (!hasMedia) return initialStyle === 'vinyl_only' ? 'vinyl_only' : 'vinyl_only';
    if (initialStyle === 'cover_card' || initialStyle === 'text_badge' || initialStyle === 'hidden') {
      return initialStyle;
    }
    return 'cover_card';
  }, [hasMedia, initialStyle]);

  const [stickerStyle, setStickerStyle] = useState<StoryMusicStickerStyle>(defaultStyle);
  const [durationSec, setDurationSec] = useState<15 | 30>(initialDurationSec);
  const [totalDuration, setTotalDuration] = useState(
    draft.initialTotalDuration && draft.initialTotalDuration >= 15
      ? Math.round(draft.initialTotalDuration)
      : draft.url && draft.url.includes('apple.com')
      ? 30
      : 30
  );
  const [startSec, setStartSec] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [localBlobUrl, setLocalBlobUrl] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; offsetPct: number }>({ active: false, offsetPct: 0 });

  useEffect(() => {
    setStartSec(Math.min(initialStartSec, Math.max(0, totalDuration - initialDurationSec)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.url, draft.title]);

  useEffect(() => {
    if (!draft.audioFile) {
      setLocalBlobUrl(null);
      return;
    }
    const url = URL.createObjectURL(draft.audioFile);
    setLocalBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [draft.audioFile]);

  const audioSrc = localBlobUrl || safeMediaUrl(draft.url);
  const artSrc = safeMediaUrl(draft.artworkUrl);

  const windowWidthPct = Math.min(100, Math.max(12, (durationSec / Math.max(1, totalDuration)) * 100));
  const maxStartSec = Math.max(0, totalDuration - durationSec);
  const clampedStartSec = Math.min(startSec, maxStartSec);
  const windowLeftPct = maxStartSec > 0 ? (clampedStartSec / totalDuration) * 100 : 0;

  // Sync audio playback with play/pause and startSec
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioSrc) return;
    if (!playing) {
      audio.pause();
      return;
    }
    const endSec = clampedStartSec + durationSec;
    if (audio.currentTime < clampedStartSec || audio.currentTime >= endSec) {
      try {
        audio.currentTime = clampedStartSec;
      } catch {
        // Metadata not ready yet; handled onLoadedMetadata
      }
    }
    audio.play().catch(() => setPlaying(false));
  }, [playing, clampedStartSec, durationSec, audioSrc]);

  const updateStartFromPointer = (clientX: number, offsetPct: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pointerPct = ((clientX - rect.left) / rect.width) * 100;
    const nextLeftPct = Math.max(0, Math.min(100 - windowWidthPct, pointerPct - offsetPct));
    const nextStart = Math.round((nextLeftPct / 100) * totalDuration);
    const bounded = Math.max(0, Math.min(maxStartSec, nextStart));
    setStartSec(bounded);
    if (audioRef.current) {
      audioRef.current.currentTime = bounded;
    }
  };

  const onTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pointerPct = ((e.clientX - rect.left) / rect.width) * 100;
    const insideWindow = pointerPct >= windowLeftPct && pointerPct <= windowLeftPct + windowWidthPct;
    const offsetPct = insideWindow ? pointerPct - windowLeftPct : windowWidthPct / 2;
    dragRef.current = { active: true, offsetPct };
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStartFromPointer(e.clientX, offsetPct);
  };

  const onTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    updateStartFromPointer(e.clientX, dragRef.current.offsetPct);
  };

  const onTrackPointerUp = () => {
    dragRef.current.active = false;
  };

  const toggleClipLength = () => {
    const nextLen: 15 | 30 = durationSec === 15 ? 30 : 15;
    setDurationSec(nextLen);
    setStartSec((prev) => Math.min(prev, Math.max(0, totalDuration - nextLen)));
  };

  const styleOptions: {
    id: StoryMusicStickerStyle;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'cover_card', label: 'Cover Card', icon: LayoutTemplate },
    { id: 'text_badge', label: 'Text Badge', icon: Type },
    { id: 'hidden', label: 'Audio Only', icon: VolumeX },
    ...(!hasMedia ? [{ id: 'vinyl_only' as const, label: 'Vinyl Disc', icon: Disc3 }] : []),
  ];

  return (
    <div className="absolute inset-0 z-50 bg-black flex flex-col overflow-hidden">
      {audioSrc && (
        <audio
          ref={audioRef}
          src={audioSrc}
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              const rounded = Math.max(15, Math.round(dur));
              setTotalDuration(rounded);
              const nextLen: 15 | 30 = rounded < 22 ? 15 : durationSec;
              setDurationSec(nextLen);
              const bounded = Math.min(startSec, Math.max(0, rounded - nextLen));
              setStartSec(bounded);
              if (bounded > 0) {
                try {
                  e.currentTarget.currentTime = bounded;
                } catch {
                  // ignore seek error before buffer ready
                }
              }
              if (playing) e.currentTarget.play().catch(() => setPlaying(false));
            }
          }}
          onTimeUpdate={(e) => {
            if (!playing) return;
            if (e.currentTarget.currentTime >= clampedStartSec + durationSec) {
              e.currentTarget.currentTime = clampedStartSec;
            }
          }}
        />
      )}

      {/* Live Preview Backdrop */}
      <div className="absolute inset-0">
        {hasMedia && mediaPreview ? (
          isVideo ? (
            <video
              src={mediaPreview}
              playsInline
              autoPlay
              loop
              muted
              className={`w-full h-full object-cover ${mediaFxClasses}`}
            />
          ) : (
            <img
              src={mediaPreview}
              alt="Story preview"
              className={`w-full h-full object-cover ${mediaFxClasses}`}
            />
          )
        ) : (
          <div className="relative w-full h-full bg-gradient-to-br from-[#1B1026] via-[#2B1328] to-[#0A0912]">
            <div className="absolute -top-20 -left-16 w-72 h-72 rounded-full bg-[#FF6B2B]/30 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -right-12 w-80 h-80 rounded-full bg-[#8B5CF6]/35 blur-3xl pointer-events-none" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/25 to-black/85 pointer-events-none" />
      </div>

      {/* 1. Top Bar: Cancel | Style Switcher | Done */}
      <div className="relative z-20 px-3 pt-3.5 pt-safe flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 px-3 rounded-full bg-black/45 backdrop-blur-md text-xs font-semibold text-white/90 hover:text-white cursor-pointer shrink-0"
        >
          Cancel
        </button>

        {/* Center Sticker Style Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 overflow-x-auto no-scrollbar">
          {styleOptions.map(({ id, label, icon: Icon }) => {
            const active = stickerStyle === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setStickerStyle(id)}
                title={id === 'hidden' ? 'Audio Only / Hidden Sticker' : label}
                aria-label={id === 'hidden' ? 'Audio Only / Hidden Sticker' : label}
                className={`h-8 px-2.5 rounded-full flex items-center gap-1 text-[11px] font-semibold transition-all cursor-pointer shrink-0 ${
                  active ? 'bg-white text-black' : 'text-white/80 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            onDone({
              title: draft.title,
              artist: draft.artist,
              url: draft.url,
              artworkUrl: draft.artworkUrl || null,
              audioFile: draft.audioFile,
              stickerStyle,
              startSec: clampedStartSec,
              durationSec,
            });
          }}
          className="h-9 px-4 rounded-full bg-white text-black text-xs font-bold hover:opacity-95 cursor-pointer shrink-0"
        >
          Done
        </button>
      </div>

      {/* Center Live Sticker Preview */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center pointer-events-none">
        {stickerStyle === 'vinyl_only' && !hasMedia ? (
          <div className="flex flex-col items-center">
            <div
              className={`w-52 h-52 rounded-full bg-[#09090D] border-[6px] border-white/10 shadow-[0_24px_80px_rgba(236,72,153,0.35)] flex items-center justify-center ${
                playing ? 'animate-spin-slow' : ''
              }`}
            >
              <div className="w-40 h-40 rounded-full border border-white/10 flex items-center justify-center">
                <div className="w-28 h-28 rounded-full border border-white/10 flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full jovix-gradient overflow-hidden flex items-center justify-center shadow-inner relative">
                    {artSrc && (
                      <img
                        src={artSrc}
                        alt={draft.title}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )}
                    <div className="relative z-10 w-4 h-4 rounded-full bg-[#09090D]" />
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-5 text-lg font-extrabold text-white drop-shadow">{draft.title}</p>
            <p className="text-xs text-white/75 mt-1">{draft.artist}</p>
          </div>
        ) : stickerStyle === 'cover_card' ? (
          <div className="inline-flex items-center gap-3 bg-white text-black px-3.5 py-2.5 rounded-2xl shadow-2xl max-w-[260px]">
            <span className="w-12 h-12 rounded-xl jovix-gradient overflow-hidden flex items-center justify-center text-white shrink-0">
              {artSrc ? (
                <img src={artSrc} alt={draft.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <Music className="w-6 h-6" />
              )}
            </span>
            <div className="min-w-0 text-left">
              <p className="text-sm font-extrabold leading-tight truncate">{draft.title}</p>
              <p className="text-xs text-zinc-600 truncate mt-0.5">{draft.artist}</p>
            </div>
          </div>
        ) : stickerStyle === 'text_badge' ? (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/25 text-white shadow-2xl max-w-[280px]">
            <Music className="w-4 h-4 text-[#FACC15] shrink-0" />
            <span className="text-sm font-bold truncate">{draft.title}</span>
            <span className="text-xs text-white/70 truncate">· {draft.artist}</span>
          </div>
        ) : (
          <div className="px-4 py-2.5 rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 inline-flex items-center gap-2 text-white/90">
            <VolumeX className="w-4 h-4 text-[#EC4899]" />
            <span className="text-xs font-semibold">Audio only — no sticker shown on story</span>
          </div>
        )}
        <p className="mt-4 text-[11px] font-medium text-white/65">
          Drag the waveform below to pick your {durationSec}s clip
        </p>
      </div>

      {/* 2. Bottom Interactive Scrubber Bar */}
      <div className="relative z-20 px-4 pt-3 pb-6 pb-safe space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-white/75 px-12">
          <span>{formatTime(clampedStartSec)}</span>
          <span className="font-semibold text-[#FACC15]">
            {formatTime(clampedStartSec)} – {formatTime(Math.min(totalDuration, clampedStartSec + durationSec))}
          </span>
          <span>{formatTime(totalDuration)}</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Left Circular 15s / 30s Toggle */}
          <button
            type="button"
            onClick={toggleClipLength}
            aria-label={`Clip length ${durationSec} seconds. Tap to toggle.`}
            className="w-11 h-11 rounded-full border-2 border-white bg-black/60 backdrop-blur-md text-white text-xs font-extrabold flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
          >
            {durationSec}s
          </button>

          {/* Center Horizontally Draggable Waveform Bar with Neon Yellow-Pink-Purple Gradient Window */}
          <div
            ref={trackRef}
            onPointerDown={onTrackPointerDown}
            onPointerMove={onTrackPointerMove}
            onPointerUp={onTrackPointerUp}
            onPointerCancel={onTrackPointerUp}
            className="relative flex-1 h-14 rounded-2xl bg-[#111118]/90 border border-white/15 px-2 flex items-center gap-[3px] overflow-hidden touch-none cursor-ew-resize select-none"
          >
            {WAVE_BARS.map((h, i) => {
              const barPct = (i / WAVE_BARS.length) * 100;
              const inside = barPct >= windowLeftPct && barPct <= windowLeftPct + windowWidthPct;
              return (
                <span
                  key={i}
                  style={{
                    height: `${h}%`,
                    background: inside
                      ? 'linear-gradient(180deg, #FACC15 0%, #EC4899 52%, #8B5CF6 100%)'
                      : 'rgba(255,255,255,0.22)',
                  }}
                  className="flex-1 rounded-full transition-colors pointer-events-none"
                />
              );
            })}

            {/* Glowing Neon Window Frame */}
            <div
              style={{
                left: `${windowLeftPct}%`,
                width: `${windowWidthPct}%`,
                borderImage: 'linear-gradient(90deg, #FACC15, #EC4899, #8B5CF6) 1',
              }}
              className="absolute inset-y-0 border-[3px] rounded-xl pointer-events-none shadow-[0_0_24px_rgba(236,72,153,0.45)]"
            />
          </div>

          {/* Right Play / Pause Button */}
          <button
            type="button"
            disabled={!audioSrc}
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause clip preview' : 'Play clip preview'}
            className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45 active:scale-95 transition-transform"
          >
            {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
          </button>
        </div>

        <p className="text-[11px] text-center text-white/60 truncate">
          {draft.title} · {draft.artist}
        </p>
      </div>
    </div>
  );
}
