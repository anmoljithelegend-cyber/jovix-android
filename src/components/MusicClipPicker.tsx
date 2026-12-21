import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Music,
  Search,
  Upload,
  Bookmark,
  Play,
  Pause,
  Scissors,
  X,
  Loader2,
  Volume2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { safeMediaUrl } from '../lib/helpers';
import {
  searchItunesSongs,
  TRENDING_MUSIC_QUERY,
  type ItunesTrack,
} from '../lib/itunesMusic';

export interface MusicClipSelection {
  musicName: string;
  musicArtist: string;
  musicUrl: string | null;
  artworkUrl?: string | null;
  audioFile: File | null;
  clipDuration: 15 | 30;
  startSec: number;
  totalDuration: number;
}

interface CatalogTrack {
  key: string;
  title: string;
  artist: string;
  url: string | null;
  artworkUrl?: string | null;
  usageCount: number;
  durationSec?: number;
}

interface MusicClipPickerProps {
  value: MusicClipSelection | null;
  onChange: (next: MusicClipSelection | null) => void;
  onToast?: (msg: string, tone?: 'info' | 'error') => void;
}

const SAVED_TRACKS_KEY = 'jovix_saved_tracks_v2';

const WAVE_BARS = [
  32, 58, 44, 78, 62, 92, 48, 70, 84, 38, 66, 96, 54, 42, 76, 88,
  50, 64, 90, 40, 74, 56, 82, 46, 68, 94, 52, 36, 72, 86, 48, 60,
  78, 44, 90, 64, 38, 76, 58, 84, 46, 70, 92, 54, 40, 66, 80, 50,
];

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c += 1) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i += 1) {
    for (let c = 0; c < numChannels; c += 1) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function trimAudioFileToWav(
  file: File,
  startSec: number,
  durationSec: 15 | 30
): Promise<File> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return file;
    const raw = await file.arrayBuffer();
    const ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(raw.slice(0));
    const safeStart = Math.max(0, Math.min(startSec, Math.max(0, decoded.duration - 1)));
    const safeEnd = Math.min(decoded.duration, safeStart + durationSec);
    const frameStart = Math.floor(safeStart * decoded.sampleRate);
    const frameEnd = Math.max(frameStart + 1, Math.floor(safeEnd * decoded.sampleRate));
    const length = frameEnd - frameStart;

    const sliced = ctx.createBuffer(
      Math.min(2, decoded.numberOfChannels),
      length,
      decoded.sampleRate
    );
    for (let c = 0; c < sliced.numberOfChannels; c += 1) {
      sliced.copyToChannel(decoded.getChannelData(c).subarray(frameStart, frameEnd), c);
    }

    const wavBlob = encodeAudioBufferToWav(sliced);
    await ctx.close().catch(() => {});
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'jovix_clip';
    return new File([wavBlob], `${baseName}_${durationSec}s.wav`, { type: 'audio/wav' });
  } catch {
    return file;
  }
}

function loadSavedTracks(): CatalogTrack[] {
  try {
    const raw = localStorage.getItem(SAVED_TRACKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function MusicClipPicker({ value, onChange, onToast }: MusicClipPickerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'for_you' | 'trending' | 'saved' | 'original'>('for_you');
  const [search, setSearch] = useState('');
  const [itunesTracks, setItunesTracks] = useState<ItunesTrack[]>([]);
  const [supabaseTracks, setSupabaseTracks] = useState<CatalogTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [savedTracks, setSavedTracks] = useState<CatalogTrack[]>(loadSavedTracks);

  const [customTitle, setCustomTitle] = useState('');
  const [customArtist, setCustomArtist] = useState('');
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; offsetPct: number }>({ active: false, offsetPct: 0 });

  // Fetch real Bollywood / Hindi / Punjabi / Pop songs immediately when picker opens or search changes
  useEffect(() => {
    if (!open || tab === 'original' || tab === 'saved') return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const q = search.trim() || (tab === 'trending' ? TRENDING_MUSIC_QUERY : '');
        const results = await searchItunesSongs(q, 25, controller.signal);
        setItunesTracks(results);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setFetchError('Could not reach iTunes catalog. Showing saved or shared songs.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search.trim() ? 280 : 0);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, tab, search]);

  // Also load any shared tracks from Supabase once per picker open
  useEffect(() => {
    if (!open || supabaseTracks.length > 0) return;
    let active = true;
    (async () => {
      try {
        const [postsRes, reelsRes, storiesRes] = await Promise.all([
          supabase.from('posts').select('music_name, music_url').not('music_name', 'is', null).limit(40),
          supabase.from('reels').select('audio_name, music_url').not('audio_name', 'is', null).limit(40),
          supabase.from('stories').select('music_name, music_url').not('music_name', 'is', null).limit(40),
        ]);
        const map = new Map<string, CatalogTrack>();
        const add = (rawName?: string | null, rawUrl?: string | null) => {
          const clean = rawName?.trim();
          if (!clean) return;
          const parts = clean.split(' - ');
          const title = parts[0].trim();
          const artist = parts.slice(1).join(' - ').trim() || 'Original audio';
          const key = clean.toLowerCase();
          if (map.has(key)) {
            map.get(key)!.usageCount += 1;
          } else {
            map.set(key, { key, title, artist, url: rawUrl || null, usageCount: 1 });
          }
        };
        (postsRes.data || []).forEach((r) => add(r.music_name, r.music_url));
        (reelsRes.data || []).forEach((r) => add(r.audio_name, r.music_url));
        (storiesRes.data || []).forEach((r) => add(r.music_name, r.music_url));
        if (active) setSupabaseTracks(Array.from(map.values()));
      } catch {
        // Non-blocking fallback
      }
    })();
    return () => {
      active = false;
    };
  }, [open, supabaseTracks.length]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_TRACKS_KEY, JSON.stringify(savedTracks));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedTracks]);

  useEffect(() => {
    return () => {
      if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
    };
  }, [localAudioUrl]);

  const activeAudioSrc = useMemo(() => {
    if (value?.audioFile && localAudioUrl) return localAudioUrl;
    return safeMediaUrl(value?.musicUrl);
  }, [value?.audioFile, value?.musicUrl, localAudioUrl]);

  // Keep preview looping cleanly inside [startSec, startSec + clipDuration]
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !value || !activeAudioSrc) return;
    if (!previewPlaying) {
      audio.pause();
      return;
    }
    const endSec = value.startSec + value.clipDuration;
    if (audio.currentTime < value.startSec || audio.currentTime >= endSec) {
      try {
        audio.currentTime = value.startSec;
      } catch {
        // handled onLoadedMetadata
      }
    }
    audio.play().catch(() => setPreviewPlaying(false));
  }, [previewPlaying, value?.startSec, value?.clipDuration, activeAudioSrc, value]);

  const displayedTracks: CatalogTrack[] = useMemo(() => {
    if (tab === 'saved') {
      const q = search.trim().toLowerCase();
      return q
        ? savedTracks.filter(
            (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
          )
        : savedTracks;
    }
    const merged: CatalogTrack[] = itunesTracks.map((t) => ({
      key: t.key,
      title: t.title,
      artist: t.artist,
      url: t.previewUrl,
      artworkUrl: t.artworkUrl,
      usageCount: 1,
      durationSec: t.durationSec,
    }));
    const seen = new Set(merged.map((t) => t.key));
    const q = search.trim().toLowerCase();
    for (const s of supabaseTracks) {
      if (seen.has(s.key)) continue;
      if (!s.url) continue;
      if (q && !s.title.toLowerCase().includes(q) && !s.artist.toLowerCase().includes(q)) continue;
      merged.push(s);
    }
    return merged;
  }, [tab, search, itunesTracks, supabaseTracks, savedTracks]);

  const isTrackSaved = (key: string) => savedTracks.some((t) => t.key === key);

  const toggleSave = (track: CatalogTrack) => {
    setSavedTracks((prev) =>
      prev.some((t) => t.key === track.key)
        ? prev.filter((t) => t.key !== track.key)
        : [track, ...prev]
    );
  };

  const handleAudioFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
    const objUrl = URL.createObjectURL(file);
    setLocalAudioUrl(objUrl);
    const cleanTitle = customTitle.trim() || file.name.replace(/\.[^.]+$/, '');
    onChange({
      musicName: cleanTitle,
      musicArtist: customArtist.trim() || 'Original audio',
      musicUrl: objUrl,
      artworkUrl: null,
      audioFile: file,
      clipDuration: 15,
      startSec: 0,
      totalDuration: 180,
    });
    setCustomTitle(cleanTitle);
    setOpen(false);
    setPreviewPlaying(true);
    onToast?.('Audio loaded — drag the waveform to trim your clip');
  };

  const selectCatalogTrack = (track: CatalogTrack) => {
    if (localAudioUrl) {
      URL.revokeObjectURL(localAudioUrl);
      setLocalAudioUrl(null);
    }
    onChange({
      musicName: track.title,
      musicArtist: track.artist,
      musicUrl: track.url,
      artworkUrl: track.artworkUrl || null,
      audioFile: null,
      clipDuration: 15,
      startSec: 0,
      totalDuration: track.durationSec || 30,
    });
    setOpen(false);
    setPreviewPlaying(Boolean(track.url));
  };

  const maxStart = value ? Math.max(0, value.totalDuration - value.clipDuration) : 0;
  const clipPctWidth =
    value && value.totalDuration > 0
      ? Math.min(100, Math.max(14, (value.clipDuration / value.totalDuration) * 100))
      : 50;
  const clipPctLeft =
    value && value.totalDuration > 0 && maxStart > 0
      ? Math.min(100 - clipPctWidth, (value.startSec / value.totalDuration) * 100)
      : 0;

  const updateStartFromPointer = (clientX: number, offsetPct: number) => {
    if (!value || !waveRef.current) return;
    const rect = waveRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pointerPct = ((clientX - rect.left) / rect.width) * 100;
    const nextLeftPct = Math.max(0, Math.min(100 - clipPctWidth, pointerPct - offsetPct));
    const nextStart = Math.max(
      0,
      Math.min(maxStart, Math.round((nextLeftPct / 100) * value.totalDuration))
    );
    onChange({ ...value, startSec: nextStart });
    if (audioRef.current) {
      try {
        audioRef.current.currentTime = nextStart;
      } catch {
        // ignore seek error before metadata ready
      }
    }
  };

  const artSrc = safeMediaUrl(value?.artworkUrl);

  return (
    <div className="space-y-2.5">
      {activeAudioSrc && (
        <audio
          ref={audioRef}
          src={activeAudioSrc}
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (value && Number.isFinite(dur) && dur > 0) {
              const rounded = Math.max(15, Math.round(dur));
              const clampedClip: 15 | 30 = rounded < 22 ? 15 : value.clipDuration;
              const nextStart = Math.min(value.startSec, Math.max(0, rounded - clampedClip));
              onChange({
                ...value,
                totalDuration: rounded,
                clipDuration: clampedClip,
                startSec: nextStart,
              });
              if (previewPlaying) {
                e.currentTarget.play().catch(() => setPreviewPlaying(false));
              }
            }
          }}
          onTimeUpdate={(e) => {
            if (!value || !previewPlaying) return;
            const endSec = value.startSec + value.clipDuration;
            if (e.currentTarget.currentTime >= endSec) {
              e.currentTarget.currentTime = value.startSec;
            }
          }}
        />
      )}

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-1.5 text-xs font-medium text-[#9494A3]">
          <Music className="w-3.5 h-3.5" />
          Music &amp; 15s / 30s Clip Trimmer
        </label>
        {value && (
          <button
            type="button"
            onClick={() => {
              setPreviewPlaying(false);
              onChange(null);
            }}
            className="text-[11px] text-[#9494A3] hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3 h-3" />
            Remove
          </button>
        )}
      </div>

      {/* Selected track card + interactive 15s/30s clip trimmer */}
      {value ? (
        <div className="rounded-xl bg-[#14141D] border border-[#2C2C38] p-3 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg jovix-gradient overflow-hidden flex items-center justify-center text-white shrink-0">
              {artSrc ? (
                <img src={artSrc} alt={value.musicName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <Music className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">{value.musicName}</p>
              <p className="text-[11px] text-[#9494A3] truncate">
                {value.musicArtist} · {value.clipDuration}s clip
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="h-8 px-3 rounded-lg bg-[#1F1F2B] border border-[#323242] text-[11px] font-semibold text-[#E4E4EC] hover:text-white cursor-pointer shrink-0"
            >
              Change
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-[#C2C2CE]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Scissors className="w-3.5 h-3.5 text-[#EC4899]" />
              Drag waveform to trim
            </span>
            <span className="font-mono text-[#FACC15] font-semibold">
              {formatSec(value.startSec)} – {formatSec(Math.min(value.totalDuration, value.startSec + value.clipDuration))}
            </span>
          </div>

          {/* Interactive Scrubber Bar: 15s/30s toggle | Neon Waveform | Play/Pause */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const nextLen: 15 | 30 = value.clipDuration === 15 ? 30 : 15;
                const nextStart = Math.min(value.startSec, Math.max(0, value.totalDuration - nextLen));
                onChange({ ...value, clipDuration: nextLen, startSec: nextStart });
              }}
              className="w-10 h-10 rounded-full border-2 border-white bg-black/60 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
              aria-label={`Clip length ${value.clipDuration}s. Tap to switch.`}
            >
              {value.clipDuration}s
            </button>

            <div
              ref={waveRef}
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pointerPct = ((e.clientX - rect.left) / rect.width) * 100;
                const inside = pointerPct >= clipPctLeft && pointerPct <= clipPctLeft + clipPctWidth;
                const offsetPct = inside ? pointerPct - clipPctLeft : clipPctWidth / 2;
                dragRef.current = { active: true, offsetPct };
                e.currentTarget.setPointerCapture(e.pointerId);
                updateStartFromPointer(e.clientX, offsetPct);
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                updateStartFromPointer(e.clientX, dragRef.current.offsetPct);
              }}
              onPointerUp={() => {
                dragRef.current.active = false;
              }}
              onPointerCancel={() => {
                dragRef.current.active = false;
              }}
              className="relative flex-1 h-12 rounded-xl bg-[#0B0B10] border border-[#24242E] px-1.5 flex items-center gap-[2px] overflow-hidden touch-none cursor-ew-resize select-none"
            >
              {WAVE_BARS.map((h, i) => {
                const barPct = (i / WAVE_BARS.length) * 100;
                const inside = barPct >= clipPctLeft && barPct <= clipPctLeft + clipPctWidth;
                return (
                  <span
                    key={i}
                    style={{
                      height: `${h}%`,
                      background: inside
                        ? 'linear-gradient(180deg, #FACC15 0%, #EC4899 52%, #8B5CF6 100%)'
                        : '#2C2C3A',
                    }}
                    className="flex-1 rounded-full transition-colors pointer-events-none"
                  />
                );
              })}
              <div
                style={{
                  left: `${clipPctLeft}%`,
                  width: `${clipPctWidth}%`,
                  borderImage: 'linear-gradient(90deg, #FACC15, #EC4899, #8B5CF6) 1',
                }}
                className="absolute inset-y-0 border-2 rounded-lg pointer-events-none"
              />
            </div>

            <button
              type="button"
              disabled={!activeAudioSrc}
              onClick={() => setPreviewPlaying((p) => !p)}
              className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center shrink-0 disabled:opacity-45 cursor-pointer active:scale-95 transition-transform"
              aria-label={previewPlaying ? 'Pause clip preview' : 'Play clip preview'}
            >
              {previewPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] hover:border-[#EC4899]/60 text-sm text-[#C2C2CE] flex items-center justify-between cursor-pointer transition-colors"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Music className="w-4 h-4 text-[#EC4899]" />
            <span>Add music &amp; trim 15s / 30s clip</span>
          </span>
          <span className="text-xs font-semibold text-[#EC4899]">Choose</span>
        </button>
      )}

      {/* Expandable Live Music Picker drawer */}
      {open && (
        <div className="rounded-xl bg-[#111118] border border-[#2C2C38] p-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#7A7A8C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (tab === 'original' || tab === 'saved') setTab('for_you');
                }}
                placeholder="Search Bollywood, Hindi, Punjabi, Pop..."
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#18181F] border border-[#2A2A38] text-xs text-white placeholder:text-[#7A7A8C] focus:outline-none focus:border-[#EC4899]"
              />
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-[#EC4899] px-1 cursor-pointer"
            >
              Done
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {([
              { id: 'for_you', label: 'For you' },
              { id: 'trending', label: 'Trending' },
              { id: 'saved', label: 'Saved' },
              { id: 'original', label: 'Original audio' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`h-7 px-3 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${
                  tab === t.id ? 'bg-white text-black' : 'bg-[#18181F] text-[#C2C2CE] border border-[#262632]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'original' ? (
            <div className="space-y-2">
              <label className="flex items-center justify-center gap-2 py-3.5 px-3 rounded-xl bg-[#18181F] border border-dashed border-[#3B3B4D] hover:border-[#EC4899] cursor-pointer text-xs font-semibold text-[#E4E4EC]">
                <Upload className="w-4 h-4 text-[#EC4899]" />
                <span>{value?.audioFile ? value.audioFile.name : 'Upload audio file (MP3, M4A, WAV)'}</span>
                <input type="file" accept="audio/*" onChange={handleAudioFilePick} className="sr-only" />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Track title"
                  className="h-9 px-3 rounded-lg bg-[#18181F] border border-[#2A2A38] text-xs text-white focus:outline-none focus:border-[#EC4899]"
                />
                <input
                  type="text"
                  value={customArtist}
                  onChange={(e) => setCustomArtist(e.target.value)}
                  placeholder="Artist (optional)"
                  className="h-9 px-3 rounded-lg bg-[#18181F] border border-[#2A2A38] text-xs text-white focus:outline-none focus:border-[#EC4899]"
                />
              </div>
              <button
                type="button"
                disabled={!customTitle.trim()}
                onClick={() => {
                  onChange({
                    musicName: customTitle.trim(),
                    musicArtist: customArtist.trim() || 'Original audio',
                    musicUrl: value?.musicUrl || null,
                    artworkUrl: null,
                    audioFile: value?.audioFile || null,
                    clipDuration: value?.clipDuration || 15,
                    startSec: 0,
                    totalDuration: value?.totalDuration || 180,
                  });
                  setOpen(false);
                }}
                className="w-full h-9 rounded-lg jovix-gradient text-white text-xs font-bold disabled:opacity-45 cursor-pointer"
              >
                Use Track
              </button>
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto space-y-1">
              {/* Separate top option for Original Audio upload */}
              <button
                type="button"
                onClick={() => setTab('original')}
                className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-[#18181F] hover:bg-[#20202C] border border-[#262632] text-left cursor-pointer mb-1.5"
              >
                <span className="w-9 h-9 rounded-lg bg-[#252534] flex items-center justify-center text-[#EC4899] shrink-0">
                  <Upload className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-white">Original audio</span>
                  <span className="block text-[11px] text-[#9494A3]">Upload MP3, M4A, or WAV from your device</span>
                </span>
              </button>

              {fetchError && (
                <p className="text-[11px] text-amber-300 px-1 pb-1">{fetchError}</p>
              )}

              {loading ? (
                <div className="py-8 flex flex-col items-center justify-center gap-2 text-[#9494A3]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#EC4899]" />
                  <span className="text-[11px]">Loading real songs...</span>
                </div>
              ) : displayedTracks.length === 0 ? (
                <div className="py-5 text-center space-y-1">
                  <Volume2 className="w-5 h-5 text-[#6E6E7F] mx-auto" />
                  <p className="text-[11px] text-[#9494A3]">
                    {tab === 'saved'
                      ? 'No saved songs yet — tap the bookmark icon on any song.'
                      : 'No matching songs found. Try another search.'}
                  </p>
                </div>
              ) : (
                displayedTracks.map((track) => {
                  const isSaved = isTrackSaved(track.key);
                  const art = safeMediaUrl(track.artworkUrl);
                  return (
                    <div
                      key={track.key}
                      className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[#1A1A24]"
                    >
                      <button
                        type="button"
                        onClick={() => selectCatalogTrack(track)}
                        className="flex-1 flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                      >
                        <span className="w-9 h-9 rounded-lg jovix-gradient overflow-hidden flex items-center justify-center text-white shrink-0">
                          {art ? (
                            <img src={art} alt={track.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          ) : (
                            <Music className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-white truncate">{track.title}</span>
                          <span className="block text-[11px] text-[#9494A3] truncate">{track.artist}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSave(track)}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[#9494A3] hover:text-white cursor-pointer"
                        aria-label="Bookmark track"
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#EC4899] text-[#EC4899]' : ''}`} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
