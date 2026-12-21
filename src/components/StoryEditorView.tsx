import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Type,
  Smile,
  Music,
  Sparkles,
  AtSign,
  PenTool,
  Download,
  Star,
  MapPin,
  Search,
  Undo2,
  Trash2,
  ImagePlus,
  Loader2,
  Check,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bookmark,
  Link2,
  Hash,
  Timer,
  MessageCircleQuestion,
  BarChart3,
  Frame,
  Plus,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Upload,
  Camera,
  Film,
} from 'lucide-react';
import { supabase, uploadMediaFile } from '../lib/supabase';
import {
  FILTER_PRESETS,
  getCanvasFilter,
  getFilterClass,
  formatError,
  safeExternalUrl,
  safeMediaUrl,
  saveStoryLayoutCache,
} from '../lib/helpers';
import type {
  FilterPreset,
  Profile,
  StoryMusicMode,
  StoryMusicStickerStyle,
  StoryOverlaysLayout,
  StoryReshareCard,
} from '../types/database';
import {
  StoryMusicTrimmer,
  type StoryMusicTrimmerDraft,
} from './StoryMusicTrimmer';
import { trimAudioFileToWav } from './MusicClipPicker';
import { LiveCameraModal } from './LiveCameraModal';
import {
  searchItunesSongs,
  TRENDING_MUSIC_QUERY,
  type ItunesTrack,
} from '../lib/itunesMusic';
import { Avatar } from './JovixPrimitives';

interface StoryEditorViewProps {
  currentUserId: string;
  currentProfile: Profile | null;
  initialReshare?: StoryReshareCard | null;
  onClose: () => void;
  onPublished: () => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

type ToolPanel = null | 'text' | 'stickers' | 'music' | 'effects' | 'filters' | 'mention' | 'draw';
type FontStyleId = 'signature' | 'editor' | 'poster' | 'bubble' | 'deco';
type TextAlignMode = 'left' | 'center' | 'right';
type MusicTab = 'for_you' | 'trending' | 'saved' | 'original';
type EffectCategory = 'for_you' | 'spotlight' | 'film';
type EffectId = 'none' | 'super_hd' | 'hyperscape_aura' | 'flame_edge' | 'sketch';

interface PlacedSticker {
  id: string;
  kind:
    | 'add_yours'
    | 'frames'
    | 'photo'
    | 'questions'
    | 'poll'
    | 'link'
    | 'hashtag'
    | 'countdown'
    | 'emoji'
    | 'gif_pack';
  label: string;
  sublabel?: string;
  photoUrl?: string;
  x: number;
  y: number;
  pollVote?: 'yes' | 'no' | null;
}

interface AudioTrackItem {
  key: string;
  title: string;
  artist: string;
  url?: string | null;
  artworkUrl?: string | null;
  uses: number;
  durationSec?: number;
}

const TEXT_COLORS = [
  '#FFFFFF',
  '#0A0A0D',
  '#FF6B2B',
  '#EC4899',
  '#8B5CF6',
  '#38BDF8',
  '#22C55E',
  '#FACC15',
  '#FB7185',
];

const FONT_STYLES: { id: FontStyleId; label: string; className: string; canvasFont: string }[] = [
  { id: 'signature', label: 'Signature', className: 'font-story-signature', canvasFont: '"Caveat", cursive' },
  { id: 'editor', label: 'Editor', className: 'font-story-editor', canvasFont: '"Playfair Display", Georgia, serif' },
  { id: 'poster', label: 'Poster', className: 'font-story-poster', canvasFont: '"Oswald", Impact, sans-serif' },
  { id: 'bubble', label: 'Bubble', className: 'font-story-bubble', canvasFont: '"Fredoka", sans-serif' },
  { id: 'deco', label: 'Deco', className: 'font-story-deco', canvasFont: '"Syne", sans-serif' },
];

const STICKER_CHIPS: {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}[] = [
  { id: 'location', label: 'Location', icon: MapPin, accent: 'text-[#38BDF8]' },
  { id: 'mention', label: '@mention', icon: AtSign, accent: 'text-[#FF6B2B]' },
  { id: 'music', label: 'Music', icon: Music, accent: 'text-[#EC4899]' },
  { id: 'add_yours', label: 'Add Yours', icon: Plus, accent: 'text-[#A78BFA]' },
  { id: 'frames', label: 'Frames', icon: Frame, accent: 'text-[#E4E4EC]' },
  { id: 'photo', label: 'Photo', icon: ImagePlus, accent: 'text-[#22C55E]' },
  { id: 'questions', label: 'Questions', icon: MessageCircleQuestion, accent: 'text-[#FB7185]' },
  { id: 'poll', label: 'Poll', icon: BarChart3, accent: 'text-[#FACC15]' },
  { id: 'link', label: 'Link', icon: Link2, accent: 'text-[#38BDF8]' },
  { id: 'hashtag', label: '#hashtag', icon: Hash, accent: 'text-[#EC4899]' },
  { id: 'countdown', label: 'Countdown', icon: Timer, accent: 'text-[#FF6B2B]' },
];

const EMOJI_PACK = ['🔥', '❤️', '✨', '🎉', '😍', '🎵', '🌙', '☀️', '💯', '🚀', '📸', '🫶', '⚡', '💎', '🦋', '🖤'];
const GIF_BADGE_PACK = ['ON REPEAT', 'VIBE CHECK', 'GOLDEN HOUR', 'NEW DROP', 'LATE NIGHT', 'BTS', 'MOOD', 'LIVE NOW'];

const EFFECT_CARDS: {
  id: EffectId;
  name: string;
  category: EffectCategory;
  className: string;
  swatch: string;
  tagline: string;
}[] = [
  {
    id: 'super_hd',
    name: 'Super HD',
    category: 'for_you',
    className: 'effect-super-hd',
    swatch: 'from-sky-400 via-cyan-500 to-indigo-700',
    tagline: 'Crisp clarity & contrast',
  },
  {
    id: 'hyperscape_aura',
    name: 'Hyperscape Aura',
    category: 'spotlight',
    className: 'effect-hyperscape-aura',
    swatch: 'from-pink-500 via-purple-500 to-cyan-400',
    tagline: 'Neon prism rim glow',
  },
  {
    id: 'flame_edge',
    name: 'Flame Edge',
    category: 'spotlight',
    className: 'effect-flame-edge',
    swatch: 'from-amber-400 via-orange-600 to-rose-700',
    tagline: 'Heated ember vignette',
  },
  {
    id: 'sketch',
    name: 'Sketch',
    category: 'film',
    className: 'effect-sketch',
    swatch: 'from-zinc-100 via-zinc-500 to-zinc-900',
    tagline: 'High-contrast ink line',
  },
];

function loadSavedTracks(userId: string): AudioTrackItem[] {
  try {
    const raw = localStorage.getItem(`jovix_saved_tracks_${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function StoryEditorView({
  currentUserId,
  currentProfile,
  initialReshare = null,
  onClose,
  onPublished,
  onToast,
}: StoryEditorViewProps) {
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);
  const [reshareItem, setReshareItem] = useState<StoryReshareCard | null>(initialReshare);
  const [cameraOpen, setCameraOpen] = useState(false);

  const [activeTool, setActiveTool] = useState<ToolPanel>(null);
  const [filterName, setFilterName] = useState<FilterPreset>('Normal');

  // Effects modal state (supports Cancel reverting to previous effect)
  const [effectId, setEffectId] = useState<EffectId>('none');
  const [effectDraft, setEffectDraft] = useState<EffectId>('none');
  const [effectCategory, setEffectCategory] = useState<EffectCategory>('for_you');

  // Text Tool (`Aa`) state
  const [textOverlay, setTextOverlay] = useState('');
  const [fontStyle, setFontStyle] = useState<FontStyleId>('poster');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [textSize, setTextSize] = useState(30);
  const [textBg, setTextBg] = useState(true);
  const [textAlign, setTextAlign] = useState<TextAlignMode>('center');
  const [textPos, setTextPos] = useState({ x: 50, y: 40 });
  const [textScale, setTextScale] = useState(1);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const textDragRef = useRef<{ active: boolean; offsetX: number; offsetY: number }>({
    active: false,
    offsetX: 0,
    offsetY: 0,
  });

  // Stickers state
  const [stickerSearch, setStickerSearch] = useState('');
  const [stickerText, setStickerText] = useState('');
  const [location, setLocation] = useState('');
  const [placedStickers, setPlacedStickers] = useState<PlacedSticker[]>([]);
  const [stickerPrompt, setStickerPrompt] = useState<
    null | 'location' | 'add_yours' | 'questions' | 'poll' | 'link' | 'hashtag' | 'countdown'
  >(null);
  const [promptInput, setPromptInput] = useState('');
  const [promptSubInput, setPromptSubInput] = useState('');
  const overlayPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const stickerDragRef = useRef<{ id: string | null; offsetX: number; offsetY: number }>({
    id: null,
    offsetX: 0,
    offsetY: 0,
  });

  // Music state
  const [musicTab, setMusicTab] = useState<MusicTab>('for_you');
  const [musicSearch, setMusicSearch] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [musicName, setMusicName] = useState('');
  const [musicArtist, setMusicArtist] = useState('');
  const [musicUrlDraft, setMusicUrlDraft] = useState<string | null>(null);
  const [musicArtworkUrl, setMusicArtworkUrl] = useState<string | null>(null);
  const [itunesTracks, setItunesTracks] = useState<ItunesTrack[]>([]);
  const [supabaseTracks, setSupabaseTracks] = useState<AudioTrackItem[]>([]);
  const [tracksLoading, setTracksLoading] = useState(false);
  const [tracksError, setTracksError] = useState<string | null>(null);
  const [savedTracks, setSavedTracks] = useState<AudioTrackItem[]>(() => loadSavedTracks(currentUserId));
  const [musicPos, setMusicPos] = useState({ x: 50, y: 74 });
  const [musicDisplayMode, setMusicDisplayMode] = useState<'sticker' | 'hidden'>('sticker');
  const [musicStickerStyle, setMusicStickerStyle] = useState<StoryMusicStickerStyle>('cover_card');
  const [musicStartSec, setMusicStartSec] = useState(0);
  const [musicDurationSec, setMusicDurationSec] = useState<15 | 30>(15);
  const [trimmerDraft, setTrimmerDraft] = useState<StoryMusicTrimmerDraft | null>(null);
  const [localAudioPreview, setLocalAudioPreview] = useState<string | null>(null);
  const [editorAudioMuted, setEditorAudioMuted] = useState(false);
  const editorAudioRef = useRef<HTMLAudioElement | null>(null);
  const musicDragRef = useRef<{ active: boolean; offsetX: number; offsetY: number }>({
    active: false,
    offsetX: 0,
    offsetY: 0,
  });

  // Freely draggable Location & Mention chip positions
  const [locationPos, setLocationPos] = useState({ x: 30, y: 82 });
  const [mentionPos, setMentionPos] = useState({ x: 70, y: 82 });
  const locationDragRef = useRef<{ active: boolean; offsetX: number; offsetY: number }>({
    active: false,
    offsetX: 0,
    offsetY: 0,
  });
  const mentionDragRef = useRef<{ active: boolean; offsetX: number; offsetY: number }>({
    active: false,
    offsetX: 0,
    offsetY: 0,
  });

  useEffect(() => {
    if (!audioFile) {
      setLocalAudioPreview(null);
      return;
    }
    const url = URL.createObjectURL(audioFile);
    setLocalAudioPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [audioFile]);

  // Mentions
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionResults, setMentionResults] = useState<Profile[]>([]);
  const [mentions, setMentions] = useState<string[]>([]);

  // Caption & publishing
  const [caption, setCaption] = useState('');
  const [publishing, setPublishing] = useState<'public' | 'close_friends' | null>(null);

  // Freehand drawing canvas
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [brushColor, setBrushColor] = useState('#EC4899');
  const [brushSize, setBrushSize] = useState(5);
  const [isDrawing, setIsDrawing] = useState(false);
  const [strokeHistory, setStrokeHistory] = useState<ImageData[]>([]);
  const [hasDrawing, setHasDrawing] = useState(false);

  useEffect(() => {
    return () => {
      if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    };
  }, [mediaPreview]);

  useEffect(() => {
    try {
      localStorage.setItem(`jovix_saved_tracks_${currentUserId}`, JSON.stringify(savedTracks));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedTracks, currentUserId]);

  // Size drawing canvas to container once mounted / resized
  useEffect(() => {
    const box = canvasBoxRef.current;
    const canvas = drawCanvasRef.current;
    if (!box || !canvas) return;
    const syncSize = () => {
      const rect = box.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (canvas.width === Math.round(rect.width) && canvas.height === Math.round(rect.height)) return;
      const ctx = canvas.getContext('2d');
      const snapshot = ctx && canvas.width > 0 ? ctx.getImageData(0, 0, canvas.width, canvas.height) : null;
      canvas.width = Math.round(rect.width);
      canvas.height = Math.round(rect.height);
      if (snapshot && ctx) {
        ctx.putImageData(snapshot, 0, 0);
      }
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, [mediaPreview]);

  // Search profiles when mention panel open
  useEffect(() => {
    if (activeTool !== 'mention') return;
    let active = true;
    const timer = window.setTimeout(async () => {
      let req = supabase.from('profiles').select('*').limit(15);
      const q = mentionQuery.trim();
      if (q) {
        req = req.or(`username.ilike.%${q}%,full_name.ilike.%${q}%`);
      }
      const { data } = await req;
      if (active) setMentionResults((data || []) as Profile[]);
    }, 160);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activeTool, mentionQuery]);

  // Fetch real Bollywood / Hindi / Punjabi / Pop songs from iTunes Search API when Music sheet opens or query changes
  useEffect(() => {
    if (activeTool !== 'music' || musicTab === 'original' || musicTab === 'saved') return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setTracksLoading(true);
      setTracksError(null);
      try {
        const q = musicSearch.trim() || (musicTab === 'trending' ? TRENDING_MUSIC_QUERY : '');
        const rows = await searchItunesSongs(q, 25, controller.signal);
        setItunesTracks(rows);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setTracksError('Could not reach iTunes catalog right now.');
        }
      } finally {
        if (!controller.signal.aborted) setTracksLoading(false);
      }
    }, musicSearch.trim() ? 280 : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [activeTool, musicTab, musicSearch]);

  // Also load any shared tracks from Supabase tables
  useEffect(() => {
    if (activeTool !== 'music' || supabaseTracks.length > 0) return;
    let alive = true;
    (async () => {
      try {
        const [pRes, rRes, sRes, nRes] = await Promise.all([
          supabase.from('posts').select('music_name, music_url').not('music_name', 'is', null).limit(40),
          supabase.from('reels').select('audio_name, music_url').not('audio_name', 'is', null).limit(40),
          supabase.from('stories').select('music_name, music_url').not('music_name', 'is', null).limit(40),
          supabase.from('notes').select('music_name').not('music_name', 'is', null).limit(30),
        ]);
        const counts = new Map<string, AudioTrackItem>();
        const pushTrack = (raw?: string | null, url?: string | null) => {
          const clean = raw?.trim();
          if (!clean) return;
          const parts = clean.split(' - ');
          const title = parts[0].trim();
          const artist = parts.slice(1).join(' - ').trim() || 'Original audio';
          const key = clean.toLowerCase();
          const existing = counts.get(key);
          if (existing) {
            existing.uses += 1;
            if (!existing.url && url) existing.url = url;
          } else {
            counts.set(key, { key, title, artist, url: url || null, uses: 1 });
          }
        };
        (pRes.data || []).forEach((x: { music_name?: string | null; music_url?: string | null }) =>
          pushTrack(x.music_name, x.music_url)
        );
        (rRes.data || []).forEach((x: { audio_name?: string | null; music_url?: string | null }) =>
          pushTrack(x.audio_name, x.music_url)
        );
        (sRes.data || []).forEach((x: { music_name?: string | null; music_url?: string | null }) =>
          pushTrack(x.music_name, x.music_url)
        );
        (nRes.data || []).forEach((x: { music_name?: string | null }) => pushTrack(x.music_name, null));

        if (alive) {
          setSupabaseTracks(Array.from(counts.values()));
        }
      } catch {
        // Non-blocking supplement to iTunes catalog
      }
    })();
    return () => {
      alive = false;
    };
  }, [activeTool, supabaseTracks.length]);

  const displayedTracks = useMemo(() => {
    const q = musicSearch.trim().toLowerCase();
    if (musicTab === 'saved') {
      return q
        ? savedTracks.filter(
            (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
          )
        : savedTracks;
    }
    const merged: AudioTrackItem[] = itunesTracks.map((t) => ({
      key: t.key,
      title: t.title,
      artist: t.artist,
      url: t.previewUrl,
      artworkUrl: t.artworkUrl,
      uses: 1,
      durationSec: t.durationSec,
    }));
    const seen = new Set(merged.map((t) => t.key));
    for (const s of supabaseTracks) {
      if (seen.has(s.key) || !s.url) continue;
      if (q && !s.title.toLowerCase().includes(q) && !s.artist.toLowerCase().includes(q)) continue;
      merged.push(s);
    }
    return merged;
  }, [musicTab, musicSearch, itunesTracks, supabaseTracks, savedTracks]);

  const isTrackSaved = (key: string) => savedTracks.some((t) => t.key === key);

  const toggleSaveTrack = (track: AudioTrackItem) => {
    setSavedTracks((prev) =>
      prev.some((t) => t.key === track.key)
        ? prev.filter((t) => t.key !== track.key)
        : [track, ...prev]
    );
  };

  const applyTrack = (track: AudioTrackItem) => {
    setTrimmerDraft({
      title: track.title,
      artist: track.artist,
      url: track.url || null,
      artworkUrl: track.artworkUrl || null,
      audioFile: null,
      initialTotalDuration: track.durationSec || 30,
    });
  };

  const handleMediaPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
    setIsVideo(file.type.startsWith('video/'));
    setStrokeHistory([]);
    setHasDrawing(false);
    const canvas = drawCanvasRef.current;
    if (canvas) {
      canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const handleAudioPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const cleanName = file.name.replace(/\.[^.]+$/, '');
    setTrimmerDraft({
      title: cleanName,
      artist: 'Original audio',
      url: null,
      audioFile: file,
    });
    e.target.value = '';
  };

  const handleOverlayPhotoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPlacedStickers((prev) => [
      ...prev,
      {
        id: `photo-${Date.now()}`,
        kind: 'photo',
        label: 'Photo',
        photoUrl: url,
        x: 50,
        y: 52,
      },
    ]);
    setActiveTool(null);
    e.target.value = '';
  };

  const toggleMention = (username: string) => {
    const clean = username.replace(/^@/, '');
    setMentions((prev) =>
      prev.includes(clean) ? prev.filter((u) => u !== clean) : [...prev, clean]
    );
  };

  const openStickerChip = (chipId: string) => {
    if (chipId === 'mention') {
      setActiveTool('mention');
      return;
    }
    if (chipId === 'music') {
      setActiveTool('music');
      return;
    }
    if (chipId === 'photo') {
      overlayPhotoInputRef.current?.click();
      return;
    }
    if (chipId === 'frames') {
      setPlacedStickers((prev) => [
        ...prev,
        {
          id: `frames-${Date.now()}`,
          kind: 'frames',
          label: currentProfile?.username ? `@${currentProfile.username}` : 'Snapshot',
          sublabel: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          x: 50,
          y: 54,
        },
      ]);
      setActiveTool(null);
      return;
    }
    if (
      chipId === 'location' ||
      chipId === 'add_yours' ||
      chipId === 'questions' ||
      chipId === 'poll' ||
      chipId === 'link' ||
      chipId === 'hashtag' ||
      chipId === 'countdown'
    ) {
      setStickerPrompt(chipId);
      setPromptInput(chipId === 'location' ? location : '');
      setPromptSubInput('');
    }
  };

  const confirmStickerPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stickerPrompt) return;
    const val = promptInput.trim();
    if (!val) {
      onToast('Enter a value first', 'error');
      return;
    }

    if (stickerPrompt === 'location') {
      setLocation(val);
      setStickerPrompt(null);
      setActiveTool(null);
      return;
    }

    if (stickerPrompt === 'link') {
      const safe = safeExternalUrl(val);
      if (!safe) {
        onToast('Enter a valid http(s) link', 'error');
        return;
      }
      setPlacedStickers((prev) => [
        ...prev,
        {
          id: `link-${Date.now()}`,
          kind: 'link',
          label: promptSubInput.trim() || safe.replace(/^https?:\/\//, ''),
          sublabel: safe,
          x: 50,
          y: 62,
        },
      ]);
      setStickerPrompt(null);
      setActiveTool(null);
      return;
    }

    if (stickerPrompt === 'hashtag') {
      const tag = `#${val.replace(/^#+/, '').replace(/\s+/g, '')}`;
      setPlacedStickers((prev) => [
        ...prev,
        { id: `hash-${Date.now()}`, kind: 'hashtag', label: tag, x: 50, y: 58 },
      ]);
      setStickerText((prev) => (prev ? `${prev} ${tag}` : tag));
    } else if (stickerPrompt === 'add_yours') {
      setPlacedStickers((prev) => [
        ...prev,
        {
          id: `ay-${Date.now()}`,
          kind: 'add_yours',
          label: val,
          sublabel: 'Add yours',
          x: 50,
          y: 58,
        },
      ]);
    } else if (stickerPrompt === 'questions') {
      setPlacedStickers((prev) => [
        ...prev,
        {
          id: `q-${Date.now()}`,
          kind: 'questions',
          label: val,
          sublabel: 'Ask me a question',
          x: 50,
          y: 58,
        },
      ]);
    } else if (stickerPrompt === 'poll') {
      setPlacedStickers((prev) => [
        ...prev,
        {
          id: `poll-${Date.now()}`,
          kind: 'poll',
          label: val,
          sublabel: 'YES|NO',
          pollVote: null,
          x: 50,
          y: 58,
        },
      ]);
    } else if (stickerPrompt === 'countdown') {
      setPlacedStickers((prev) => [
        ...prev,
        {
          id: `cd-${Date.now()}`,
          kind: 'countdown',
          label: val,
          sublabel: promptSubInput.trim() || 'Coming soon',
          x: 50,
          y: 58,
        },
      ]);
    }

    setStickerPrompt(null);
    setActiveTool(null);
  };

  const addBadgeSticker = (text: string, kind: 'emoji' | 'gif_pack') => {
    setStickerText(text);
    setPlacedStickers((prev) => [
      ...prev,
      { id: `${kind}-${Date.now()}`, kind, label: text, x: 50, y: 60 },
    ]);
    setActiveTool(null);
  };

  // Freehand drawing pointer handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'draw') return;
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStrokeHistory((prev) => [...prev.slice(-14), ctx.getImageData(0, 0, canvas.width, canvas.height)]);
    const pt = getCanvasPoint(e);
    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setIsDrawing(true);
    setHasDrawing(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || activeTool !== 'draw') return;
    const ctx = drawCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    drawCanvasRef.current?.getContext('2d')?.closePath();
  };

  const undoDraw = () => {
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || strokeHistory.length === 0) return;
    const last = strokeHistory[strokeHistory.length - 1];
    ctx.putImageData(last, 0, 0);
    setStrokeHistory((prev) => prev.slice(0, -1));
    if (strokeHistory.length === 1) setHasDrawing(false);
  };

  const clearDraw = () => {
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setStrokeHistory([]);
    setHasDrawing(false);
  };

  // Draggable + pinch-to-zoom text handlers
  const onTextPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'draw') return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = { dist: Math.max(10, dist), scale: textScale };
      textDragRef.current.active = false;
    } else {
      const curX = (textPos.x / 100) * box.width;
      const curY = (textPos.y / 100) * box.height;
      textDragRef.current = {
        active: true,
        offsetX: e.clientX - box.left - curX,
        offsetY: e.clientY - box.top - curY,
      };
    }
  };

  const onTextPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / pinchStartRef.current.dist;
      setTextScale(Math.min(2.4, Math.max(0.55, pinchStartRef.current.scale * ratio)));
      return;
    }

    if (!textDragRef.current.active) return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    const xPct = Math.min(92, Math.max(8, ((e.clientX - box.left - textDragRef.current.offsetX) / box.width) * 100));
    const yPct = Math.min(86, Math.max(12, ((e.clientY - box.top - textDragRef.current.offsetY) / box.height) * 100));
    setTextPos({ x: xPct, y: yPct });
  };

  const onTextPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) pinchStartRef.current = null;
    if (activePointersRef.current.size === 0) textDragRef.current.active = false;
  };

  const onTextWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setTextScale((s) => Math.min(2.4, Math.max(0.55, s + delta)));
  };

  // Draggable placed stickers
  const onStickerPointerDown = (id: string, curPctX: number, curPctY: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'draw') return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    stickerDragRef.current = {
      id,
      offsetX: e.clientX - box.left - (curPctX / 100) * box.width,
      offsetY: e.clientY - box.top - (curPctY / 100) * box.height,
    };
  };

  const onStickerPointerMove = (id: string) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickerDragRef.current.id !== id) return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    const xPct = Math.min(90, Math.max(10, ((e.clientX - box.left - stickerDragRef.current.offsetX) / box.width) * 100));
    const yPct = Math.min(86, Math.max(14, ((e.clientY - box.top - stickerDragRef.current.offsetY) / box.height) * 100));
    setPlacedStickers((prev) => prev.map((s) => (s.id === id ? { ...s, x: xPct, y: yPct } : s)));
  };

  const onStickerPointerUp = () => {
    stickerDragRef.current.id = null;
  };

  // Draggable music sticker
  const onMusicPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'draw') return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    musicDragRef.current = {
      active: true,
      offsetX: e.clientX - box.left - (musicPos.x / 100) * box.width,
      offsetY: e.clientY - box.top - (musicPos.y / 100) * box.height,
    };
  };

  const onMusicPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!musicDragRef.current.active) return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    const xPct = Math.min(90, Math.max(10, ((e.clientX - box.left - musicDragRef.current.offsetX) / box.width) * 100));
    const yPct = Math.min(88, Math.max(14, ((e.clientY - box.top - musicDragRef.current.offsetY) / box.height) * 100));
    setMusicPos({ x: xPct, y: yPct });
  };

  const onMusicPointerUp = () => {
    musicDragRef.current.active = false;
  };

  // Draggable Location chip
  const onLocationPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'draw') return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    locationDragRef.current = {
      active: true,
      offsetX: e.clientX - box.left - (locationPos.x / 100) * box.width,
      offsetY: e.clientY - box.top - (locationPos.y / 100) * box.height,
    };
  };

  const onLocationPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!locationDragRef.current.active) return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    const xPct = Math.min(90, Math.max(10, ((e.clientX - box.left - locationDragRef.current.offsetX) / box.width) * 100));
    const yPct = Math.min(88, Math.max(14, ((e.clientY - box.top - locationDragRef.current.offsetY) / box.height) * 100));
    setLocationPos({ x: xPct, y: yPct });
  };

  const onLocationPointerUp = () => {
    locationDragRef.current.active = false;
  };

  // Draggable Mention chips
  const onMentionPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'draw') return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    mentionDragRef.current = {
      active: true,
      offsetX: e.clientX - box.left - (mentionPos.x / 100) * box.width,
      offsetY: e.clientY - box.top - (mentionPos.y / 100) * box.height,
    };
  };

  const onMentionPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mentionDragRef.current.active) return;
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box) return;
    const xPct = Math.min(90, Math.max(10, ((e.clientX - box.left - mentionDragRef.current.offsetX) / box.width) * 100));
    const yPct = Math.min(88, Math.max(14, ((e.clientY - box.top - mentionDragRef.current.offsetY) / box.height) * 100));
    setMentionPos({ x: xPct, y: yPct });
  };

  const onMentionPointerUp = () => {
    mentionDragRef.current.active = false;
  };

  // Save/download edited story preview
  const handleSavePreview = async () => {
    if (!mediaPreview) {
      onToast('Pick a photo or video first', 'error');
      return;
    }
    try {
      if (isVideo) {
        const a = document.createElement('a');
        a.href = mediaPreview;
        a.download = `jovix-story-${Date.now()}.mp4`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        onToast('Story video saved');
        return;
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not load preview'));
        img.src = mediaPreview;
      });

      const outW = 1080;
      const outH = 1920;
      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, outW, outH);
      ctx.filter = getCanvasFilter(filterName);

      const scale = Math.max(outW / img.width, outH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.drawImage(img, (outW - drawW) / 2, (outH - drawH) / 2, drawW, drawH);
      ctx.filter = 'none';

      if (drawCanvasRef.current && hasDrawing) {
        ctx.drawImage(drawCanvasRef.current, 0, 0, outW, outH);
      }

      if (textOverlay.trim()) {
        const fontObj = FONT_STYLES.find((f) => f.id === fontStyle) || FONT_STYLES[2];
        const fontPx = Math.round(textSize * textScale * 2.5);
        ctx.font = `700 ${fontPx}px ${fontObj.canvasFont}`;
        ctx.textAlign = textAlign;
        ctx.textBaseline = 'middle';
        const tx = (textPos.x / 100) * outW;
        const ty = (textPos.y / 100) * outH;
        const lines = textOverlay.split('\n');
        lines.forEach((line, idx) => {
          const ly = ty + (idx - (lines.length - 1) / 2) * (fontPx * 1.25);
          if (textBg) {
            const metrics = ctx.measureText(line);
            const boxX =
              textAlign === 'center'
                ? tx - metrics.width / 2 - 28
                : textAlign === 'left'
                ? tx - 28
                : tx - metrics.width - 28;
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.beginPath();
            ctx.roundRect(boxX, ly - fontPx * 0.65, metrics.width + 56, fontPx * 1.3, 24);
            ctx.fill();
          }
          ctx.fillStyle = textColor;
          ctx.fillText(line, tx, ly);
        });
      }

      const dataUrl = out.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `jovix-story-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onToast('Story saved to device');
    } catch (err) {
      onToast(formatError(err), 'error');
    }
  };

  // Helper to generate subtle blurred album-art gradient background for music-only stories
  const createMusicOnlyBackdropFile = async (): Promise<File> => {
    const out = document.createElement('canvas');
    out.width = 1080;
    out.height = 1920;
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
    bg.addColorStop(0, '#1B1026');
    bg.addColorStop(0.5, '#2B1328');
    bg.addColorStop(1, '#0A0912');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1920);

    const glow1 = ctx.createRadialGradient(260, 420, 40, 260, 420, 540);
    glow1.addColorStop(0, 'rgba(255,107,43,0.34)');
    glow1.addColorStop(1, 'rgba(255,107,43,0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, 1080, 1920);

    const glow2 = ctx.createRadialGradient(820, 1380, 40, 820, 1380, 620);
    glow2.addColorStop(0, 'rgba(139,92,246,0.38)');
    glow2.addColorStop(1, 'rgba(139,92,246,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, 1080, 1920);

    const glow3 = ctx.createRadialGradient(540, 960, 60, 540, 960, 520);
    glow3.addColorStop(0, 'rgba(236,72,153,0.28)');
    glow3.addColorStop(1, 'rgba(236,72,153,0)');
    ctx.fillStyle = glow3;
    ctx.fillRect(0, 0, 1080, 1920);

    const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/jpeg', 0.9));
    if (!blob) throw new Error('Could not generate story background');
    return new File([blob], `music-story-${Date.now()}.jpg`, { type: 'image/jpeg' });
  };

  // Publish story (public or close_friends) — supports media stories, reshared posts/reels, and music-only vinyl stories
  const handlePublish = async (audience: 'public' | 'close_friends') => {
    const isReshare = Boolean(reshareItem && !mediaFile);
    const isMusicOnly = !mediaFile && !isReshare && Boolean(musicName.trim());
    if (!mediaFile && !isReshare && !isMusicOnly) {
      onToast('Choose a photo/video, use Camera, or pick a music track first', 'error');
      return;
    }
    setPublishing(audience);
    try {
      let mediaUrl: string;
      let resolvedMediaType: 'image' | 'video' = 'image';

      if (isReshare && reshareItem) {
        mediaUrl = reshareItem.mediaUrl;
        resolvedMediaType = reshareItem.mediaType;
      } else {
        let uploadBlob: File;
        if (isMusicOnly) {
          uploadBlob = await createMusicOnlyBackdropFile();
        } else {
          uploadBlob = mediaFile!;
          if (!isVideo && hasDrawing && mediaPreview && drawCanvasRef.current) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            await new Promise<void>((resolve, reject) => {
              img.onload = () => resolve();
              img.onerror = () => reject(new Error('Failed to load image'));
              img.src = mediaPreview;
            });
            const comp = document.createElement('canvas');
            comp.width = img.width;
            comp.height = img.height;
            const cctx = comp.getContext('2d');
            if (cctx) {
              cctx.drawImage(img, 0, 0);
              cctx.drawImage(drawCanvasRef.current, 0, 0, comp.width, comp.height);
              const blob = await new Promise<Blob | null>((res) => comp.toBlob(res, 'image/jpeg', 0.92));
              if (blob) {
                uploadBlob = new File([blob], `story-${Date.now()}.jpg`, { type: 'image/jpeg' });
              }
            }
          }
        }
        mediaUrl = await uploadMediaFile(uploadBlob, 'stories', currentUserId);
        resolvedMediaType = isVideo && !isMusicOnly ? 'video' : 'image';
      }

      let musicUrl: string | null = safeMediaUrl(musicUrlDraft);
      if (audioFile) {
        const trimmedAudio = await trimAudioFileToWav(audioFile, musicStartSec, musicDurationSec);
        musicUrl = await uploadMediaFile(trimmedAudio, 'audio', currentUserId);
      }

      const resolvedMusicMode: StoryMusicMode = isMusicOnly
        ? 'vinyl_only'
        : musicStickerStyle === 'hidden' || musicDisplayMode === 'hidden'
          ? 'hidden'
          : 'sticker';
      const layout: StoryOverlaysLayout = {
        musicMode: resolvedMusicMode,
        musicStickerStyle: isMusicOnly ? 'vinyl_only' : musicStickerStyle,
        musicStartSec,
        musicDurationSec,
        sharedItem: isReshare && reshareItem ? reshareItem : undefined,
        text: textOverlay.trim()
          ? {
              x: textPos.x,
              y: textPos.y,
              scale: textScale,
              color: textColor,
              fontStyle,
              align: textAlign,
              bg: textBg,
              size: textSize,
            }
          : undefined,
        music: musicName.trim() ? { x: musicPos.x, y: musicPos.y } : undefined,
        location: location.trim() ? { x: locationPos.x, y: locationPos.y } : undefined,
        mention: mentions.length > 0 ? { x: mentionPos.x, y: mentionPos.y } : undefined,
        placedStickers: placedStickers
          .filter((s) => s.kind !== 'photo')
          .map((s) => ({
            id: s.id,
            kind: s.kind,
            label: s.label,
            sublabel: s.sublabel,
            x: s.x,
            y: s.y,
          })),
      };

      // Cache locally immediately so viewer renders exact positions even before optional SQL column migration
      saveStoryLayoutCache(mediaUrl, layout);

      const stickerSummary =
        stickerText.trim() ||
        placedStickers
          .filter((s) => s.kind !== 'photo')
          .map((s) => s.label)
          .slice(0, 2)
          .join(' • ') ||
        null;

      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const basePayload: Record<string, unknown> = {
        user_id: currentUserId,
        media_url: mediaUrl,
        media_type: resolvedMediaType,
        filter_name: filterName,
        music_name: musicName.trim() || null,
        music_url: musicUrl,
        mentions: mentions.length > 0 ? mentions : null,
        text_overlay: textOverlay.trim() || null,
        sticker_text: stickerSummary,
        location: location.trim() || null,
        audience,
        caption: caption.trim() || null,
        overlays_json: JSON.stringify(layout),
        expires_at: expiresAt,
      };

      let insertedRow: { id?: string } | null = null;
      let { data, error } = await supabase.from('stories').insert(basePayload).select('id').maybeSingle();
      insertedRow = data;

      if (error && /overlays_json/i.test(error.message)) {
        const { overlays_json: _o, ...withoutOverlays } = basePayload;
        const retry0 = await supabase.from('stories').insert(withoutOverlays).select('id').maybeSingle();
        error = retry0.error;
        insertedRow = retry0.data;
      }
      if (error && /caption/i.test(error.message)) {
        const { caption: _c, overlays_json: _o, ...withoutCaption } = basePayload;
        const retry1 = await supabase.from('stories').insert(withoutCaption).select('id').maybeSingle();
        error = retry1.error;
        insertedRow = retry1.data;
      }
      if (error && /audience/i.test(error.message)) {
        const { audience: _a, caption: _c, overlays_json: _o, ...legacyPayload } = basePayload;
        const retry2 = await supabase.from('stories').insert(legacyPayload).select('id').maybeSingle();
        error = retry2.error;
        insertedRow = retry2.data;
      }
      if (error) throw error;
      if (insertedRow?.id) {
        saveStoryLayoutCache(insertedRow.id, layout);
      }

      onToast(audience === 'close_friends' ? 'Shared to Close Friends' : 'Added to your story');
      onPublished();
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setPublishing(null);
    }
  };

  const activeEffectObj = EFFECT_CARDS.find((c) => c.id === (activeTool === 'effects' ? effectDraft : effectId));
  const filterClass = getFilterClass(filterName);
  const mediaFxClasses = `${filterClass} ${activeEffectObj ? activeEffectObj.className : ''}`;
  const currentFontObj = FONT_STYLES.find((f) => f.id === fontStyle) || FONT_STYLES[2];

  const toolbarItems: { id: ToolPanel; label: string; icon: React.ReactNode }[] = [
    { id: 'text', label: 'Text', icon: <Type className="w-5 h-5" /> },
    { id: 'stickers', label: 'Stickers', icon: <Smile className="w-5 h-5" /> },
    { id: 'music', label: 'Music', icon: <Music className="w-5 h-5" /> },
    { id: 'effects', label: 'Effects', icon: <Sparkles className="w-5 h-5" /> },
    { id: 'filters', label: 'Filters', icon: <SlidersHorizontal className="w-5 h-5" /> },
    { id: 'mention', label: 'Mention', icon: <AtSign className="w-5 h-5" /> },
    { id: 'draw', label: 'Draw', icon: <PenTool className="w-5 h-5" /> },
  ];

  const filteredStickerChips = STICKER_CHIPS.filter((c) =>
    !stickerSearch.trim() ? true : c.label.toLowerCase().includes(stickerSearch.trim().toLowerCase())
  );

  const cycleTextAlign = () => {
    setTextAlign((prev) => (prev === 'center' ? 'left' : prev === 'left' ? 'right' : 'center'));
  };

  const shownEffectCards = EFFECT_CARDS.filter((c) =>
    effectCategory === 'for_you' ? true : c.category === effectCategory
  );

  const currentEffectOverlayId = activeTool === 'effects' ? effectDraft : effectId;

  return (
    <div className="fixed inset-0 z-[100] bg-[#050507] flex flex-col items-center justify-center">
      {/* Hidden photo overlay picker */}
      <input
        ref={overlayPhotoInputRef}
        type="file"
        accept="image/*"
        onChange={handleOverlayPhotoPick}
        className="sr-only"
      />

      <div className="relative w-full h-full lg:w-[440px] lg:h-[min(92vh,860px)] lg:rounded-3xl overflow-hidden bg-[#0B0B0F] lg:border lg:border-[#24242E] flex flex-col">
        {/* Media Canvas Area */}
        <div ref={canvasBoxRef} className="relative flex-1 overflow-hidden bg-black">
          {/* Live audio preview inside Story Editor (paused while trimmer is open, loops trimmed clip window) */}
          {!trimmerDraft && (localAudioPreview || safeMediaUrl(musicUrlDraft)) && (
            <audio
              ref={editorAudioRef}
              src={localAudioPreview || safeMediaUrl(musicUrlDraft) || undefined}
              autoPlay
              muted={editorAudioMuted}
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

          {mediaPreview ? (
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
                className={`w-full h-full object-cover select-none ${mediaFxClasses}`}
              />
            )
          ) : musicName.trim() ? (
            /* Music-only story (NO photo/video): blurred album-art gradient backdrop + spinning vinyl disc */
            <div className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#1B1026] via-[#2B1328] to-[#0A0912]">
              <div className="absolute -top-20 -left-16 w-72 h-72 rounded-full bg-[#FF6B2B]/30 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -right-12 w-80 h-80 rounded-full bg-[#8B5CF6]/35 blur-3xl pointer-events-none" />
              <div className="absolute inset-0 bg-[#EC4899]/10 backdrop-blur-2xl pointer-events-none" />

              <div className="relative z-10 flex flex-col items-center px-8 text-center">
                <div className="w-52 h-52 rounded-full bg-[#09090D] border-[6px] border-white/10 shadow-[0_24px_80px_rgba(236,72,153,0.35)] flex items-center justify-center animate-spin-slow">
                  <div className="w-40 h-40 rounded-full border border-white/10 flex items-center justify-center">
                    <div className="w-28 h-28 rounded-full border border-white/10 flex items-center justify-center">
                      <div className="w-16 h-16 rounded-full jovix-gradient flex items-center justify-center shadow-inner">
                        <div className="w-4 h-4 rounded-full bg-[#09090D]" />
                      </div>
                    </div>
                  </div>
                </div>
                <p className="mt-6 text-lg font-extrabold text-white drop-shadow">
                  {musicName.split(' - ')[0]}
                </p>
                <p className="text-xs text-white/75 mt-1">
                  {musicArtist || (musicName.includes(' - ') ? musicName.split(' - ').slice(1).join(' - ') : 'Original audio')}
                </p>
                <label className="mt-5 h-8 px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Add photo or video background</span>
                  <input type="file" accept="image/*,video/*" onChange={handleMediaPick} className="sr-only" />
                </label>
              </div>
            </div>
          ) : reshareItem ? (
            /* Reshared Post/Reel card preview inside Story Editor */
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#1B1026] via-[#12121A] to-[#07070B]">
              {safeMediaUrl(reshareItem.mediaUrl) && reshareItem.mediaType === 'image' && (
                <img
                  src={safeMediaUrl(reshareItem.mediaUrl) || undefined}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-35 blur-2xl scale-110 pointer-events-none"
                />
              )}
              <div className="absolute inset-0 bg-black/35 pointer-events-none" />
              <div className={`relative z-10 w-[76%] max-w-[300px] aspect-[4/5] rounded-2xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.65)] border border-white/20 bg-black ${mediaFxClasses}`}>
                {safeMediaUrl(reshareItem.mediaUrl) && reshareItem.mediaType === 'video' ? (
                  <video
                    src={safeMediaUrl(reshareItem.mediaUrl) || undefined}
                    playsInline
                    autoPlay
                    loop
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : safeMediaUrl(reshareItem.mediaUrl) ? (
                  <img
                    src={safeMediaUrl(reshareItem.mediaUrl) || undefined}
                    alt={reshareItem.creatorUsername}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : null}
                <div className="absolute inset-x-0 top-0 p-2.5 bg-gradient-to-b from-black/75 to-transparent flex items-center justify-between">
                  <div className="inline-flex items-center gap-1.5 min-w-0">
                    <Avatar
                      src={reshareItem.creatorAvatarUrl}
                      username={reshareItem.creatorUsername}
                      size={22}
                    />
                    <span className="text-xs font-bold text-white truncate drop-shadow">
                      @{reshareItem.creatorUsername}
                    </span>
                  </div>
                  {reshareItem.kind === 'reel' && (
                    <span className="w-6 h-6 rounded-full bg-black/55 flex items-center justify-center text-white shrink-0">
                      <Film className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                {reshareItem.caption && (
                  <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/80 to-transparent">
                    <p className="text-[11px] text-white/95 line-clamp-2 leading-snug">
                      {reshareItem.caption}
                    </p>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setReshareItem(null)}
                className="absolute top-3 left-14 z-20 px-2.5 h-8 rounded-full bg-black/55 text-white text-[11px] font-medium cursor-pointer hover:bg-black/75"
              >
                Remove card
              </button>
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#111118] to-[#050507] gap-5">
              <div>
                <p className="text-lg font-extrabold text-white">Create a story</p>
                <p className="text-xs text-[#9494A3] mt-1 max-w-xs">
                  Capture live with Camera, pick from gallery, or open Music for a vinyl story.
                </p>
              </div>
              <div className="w-full max-w-[290px] grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setCameraOpen(true)}
                  className="flex flex-col items-center justify-center gap-2 py-6 px-3 rounded-2xl jovix-gradient text-white shadow-xl hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Camera className="w-7 h-7" />
                  <span className="text-sm font-bold">Camera</span>
                  <span className="text-[10px] text-white/85">Photo or video</span>
                </button>
                <label className="flex flex-col items-center justify-center gap-2 py-6 px-3 rounded-2xl bg-[#18181F] border border-[#2C2C38] hover:border-[#EC4899]/60 text-white cursor-pointer transition-colors">
                  <ImagePlus className="w-7 h-7 text-[#EC4899]" />
                  <span className="text-sm font-bold">Gallery</span>
                  <span className="text-[10px] text-[#9494A3]">Upload media</span>
                  <input type="file" accept="image/*,video/*" onChange={handleMediaPick} className="sr-only" />
                </label>
              </div>
            </div>
          )}

          {/* Live visual effect overlays */}
          {mediaPreview && currentEffectOverlayId === 'hyperscape_aura' && (
            <div
              className="absolute inset-0 pointer-events-none z-[5]"
              style={{
                background:
                  'radial-gradient(circle at 20% 25%, rgba(236,72,153,0.34), transparent 48%), radial-gradient(circle at 82% 75%, rgba(56,189,248,0.34), transparent 52%), radial-gradient(circle at 50% 50%, rgba(139,92,246,0.16), transparent 68%)',
                mixBlendMode: 'screen',
              }}
            />
          )}
          {mediaPreview && currentEffectOverlayId === 'flame_edge' && (
            <div
              className="absolute inset-0 pointer-events-none z-[5]"
              style={{
                boxShadow: 'inset 0 0 90px 26px rgba(255,107,43,0.68), inset 0 0 36px 8px rgba(239,68,68,0.58)',
              }}
            />
          )}
          {mediaPreview && currentEffectOverlayId === 'super_hd' && (
            <div
              className="absolute inset-0 pointer-events-none z-[5]"
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.08), transparent 45%, rgba(56,189,248,0.08))',
              }}
            />
          )}
          {mediaPreview && currentEffectOverlayId === 'sketch' && (
            <div
              className="absolute inset-0 pointer-events-none z-[5] opacity-25"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(-45deg, rgba(255,255,255,0.35) 0px, rgba(255,255,255,0.35) 1px, transparent 1px, transparent 5px)',
              }}
            />
          )}

          {/* Freehand Drawing Overlay */}
          <canvas
            ref={drawCanvasRef}
            onPointerDown={startDraw}
            onPointerMove={moveDraw}
            onPointerUp={endDraw}
            onPointerCancel={endDraw}
            className={`absolute inset-0 w-full h-full z-10 touch-none ${
              activeTool === 'draw' ? 'cursor-crosshair pointer-events-auto' : 'pointer-events-none'
            }`}
          />

          {/* Top Bar: varies cleanly for Text / Effects / Filters / Default */}
          {activeTool === 'effects' ? (
            <div className="absolute top-0 inset-x-0 z-40 h-14 px-4 bg-gradient-to-b from-black/80 to-transparent flex items-center justify-between pt-safe">
              <button
                type="button"
                onClick={() => {
                  setEffectDraft(effectId);
                  setActiveTool(null);
                }}
                className="text-sm font-medium text-white cursor-pointer"
              >
                Cancel
              </button>
              <span className="text-sm font-bold text-white">Effects</span>
              <button
                type="button"
                onClick={() => {
                  setEffectId(effectDraft);
                  setActiveTool(null);
                }}
                className="text-sm font-bold text-[#EC4899] cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : activeTool === 'text' || activeTool === 'filters' ? (
            <div className="absolute top-0 inset-x-0 z-40 h-14 px-4 bg-gradient-to-b from-black/70 to-transparent flex items-center justify-between pt-safe">
              {activeTool === 'text' ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={cycleTextAlign}
                    className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md text-white flex items-center justify-center cursor-pointer"
                    aria-label="Text alignment"
                  >
                    {textAlign === 'left' ? (
                      <AlignLeft className="w-4 h-4" />
                    ) : textAlign === 'right' ? (
                      <AlignRight className="w-4 h-4" />
                    ) : (
                      <AlignCenter className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextBg((v) => !v)}
                    className={`h-9 px-3 rounded-full text-xs font-bold border backdrop-blur-md cursor-pointer ${
                      textBg
                        ? 'bg-white text-black border-white'
                        : 'bg-black/50 text-white border-white/40'
                    }`}
                  >
                    A
                  </button>
                </div>
              ) : (
                <span className="text-sm font-semibold text-white">Filters</span>
              )}
              <button
                type="button"
                onClick={() => setActiveTool(null)}
                className="h-9 px-4 rounded-full bg-white text-black text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              {/* Top-left Close + Replace media button */}
              <div className="absolute top-3.5 left-3.5 right-16 z-30 flex items-center gap-2 pt-safe">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md text-white flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Close story editor"
                >
                  <X className="w-5 h-5" />
                </button>
                {mediaPreview && (
                  <label className="h-9 px-3 rounded-full bg-black/45 backdrop-blur-md text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Change</span>
                    <input type="file" accept="image/*,video/*" onChange={handleMediaPick} className="sr-only" />
                  </label>
                )}
              </div>

              {/* Right-side vertical floating icon toolbar */}
              <div className="absolute top-3.5 right-3 z-30 flex flex-col items-center gap-2 pt-safe">
                {toolbarItems.map((item) => {
                  const active = activeTool === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === 'effects') {
                          setEffectDraft(effectId);
                        }
                        setActiveTool((prev) => (prev === item.id ? null : item.id));
                      }}
                      title={item.label}
                      className={`w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center transition-all cursor-pointer ${
                        active
                          ? 'jovix-gradient text-white scale-105'
                          : 'bg-black/50 text-white hover:bg-black/70'
                      }`}
                      aria-label={item.label}
                    >
                      {item.icon}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleSavePreview}
                  title="Save"
                  className="w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md text-white flex items-center justify-center cursor-pointer"
                  aria-label="Save story preview"
                >
                  <Download className="w-5 h-5" />
                </button>
              </div>
            </>
          )}

          {/* Left-side vertical font-size slider (when Text tool active) */}
          {activeTool === 'text' && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 z-40 h-52 w-8 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex flex-col items-center justify-center py-3">
              <input
                type="range"
                min={16}
                max={58}
                value={textSize}
                onChange={(e) => setTextSize(Number(e.target.value))}
                aria-label="Font size"
                className="w-40 accent-white -rotate-90 cursor-pointer"
              />
            </div>
          )}

          {/* Draggable & Pinch-to-Zoom Text Overlay */}
          {textOverlay.trim() && (
            <div
              onPointerDown={onTextPointerDown}
              onPointerMove={onTextPointerMove}
              onPointerUp={onTextPointerUp}
              onPointerCancel={onTextPointerUp}
              onWheel={onTextWheel}
              style={{
                left: `${textPos.x}%`,
                top: `${textPos.y}%`,
                transform: `translate(-50%, -50%) scale(${textScale})`,
                color: textColor,
                fontSize: `${textSize}px`,
                textAlign,
              }}
              className={`absolute z-20 font-bold whitespace-pre-wrap max-w-[82%] px-3.5 py-1.5 rounded-2xl leading-tight select-none touch-none cursor-grab active:cursor-grabbing ${
                currentFontObj.className
              } ${textBg ? 'bg-black/55 backdrop-blur-sm' : 'drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]'}`}
            >
              {textOverlay}
            </div>
          )}

          {/* Draggable Placed Stickers */}
          {placedStickers.map((st) => (
            <div
              key={st.id}
              onPointerDown={onStickerPointerDown(st.id, st.x, st.y)}
              onPointerMove={onStickerPointerMove(st.id)}
              onPointerUp={onStickerPointerUp}
              onPointerCancel={onStickerPointerUp}
              style={{
                left: `${st.x}%`,
                top: `${st.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-20 touch-none cursor-grab active:cursor-grabbing select-none group"
            >
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setPlacedStickers((prev) => prev.filter((item) => item.id !== st.id))}
                className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-black/80 text-white hidden group-hover:flex items-center justify-center cursor-pointer z-10"
                aria-label="Remove sticker"
              >
                <X className="w-3 h-3" />
              </button>

              {st.kind === 'photo' && st.photoUrl && (
                <div className="w-28 h-36 rounded-2xl overflow-hidden border-2 border-white shadow-2xl">
                  <img src={st.photoUrl} alt="Overlay" className="w-full h-full object-cover" />
                </div>
              )}

              {st.kind === 'frames' && (
                <div className="w-40 bg-white p-2 pb-6 rounded-md shadow-2xl text-black">
                  <div className="aspect-square rounded-sm bg-black/15 flex items-center justify-center text-[10px] font-semibold uppercase tracking-wider text-black/60">
                    {st.label}
                  </div>
                  <p className="text-[10px] font-mono text-black/60 mt-1.5 text-center">{st.sublabel}</p>
                </div>
              )}

              {st.kind === 'add_yours' && (
                <div className="bg-white text-black px-3.5 py-2.5 rounded-2xl shadow-2xl min-w-[160px] text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#8B5CF6]">{st.sublabel}</p>
                  <p className="text-sm font-bold mt-0.5">{st.label}</p>
                  <span className="mt-1.5 inline-block px-3 py-1 rounded-full bg-black text-white text-[10px] font-bold">
                    Add yours
                  </span>
                </div>
              )}

              {st.kind === 'questions' && (
                <div className="bg-white text-black rounded-2xl overflow-hidden shadow-2xl w-48">
                  <div className="jovix-gradient px-3 py-2 text-[11px] font-bold text-white text-center">
                    {st.label}
                  </div>
                  <div className="px-3 py-2.5 text-[11px] text-zinc-500 text-center bg-zinc-100">
                    Type something...
                  </div>
                </div>
              )}

              {st.kind === 'poll' && (
                <div className="bg-white text-black rounded-2xl overflow-hidden shadow-2xl w-48 p-2.5 space-y-1.5">
                  <p className="text-xs font-extrabold text-center">{st.label}</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['yes', 'no'] as const).map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() =>
                          setPlacedStickers((prev) =>
                            prev.map((item) => (item.id === st.id ? { ...item, pollVote: choice } : item))
                          )
                        }
                        className={`h-8 rounded-lg text-[11px] font-extrabold uppercase cursor-pointer transition-colors ${
                          st.pollVote === choice
                            ? 'jovix-gradient text-white'
                            : 'bg-zinc-100 text-zinc-900'
                        }`}
                      >
                        {choice === 'yes' ? 'Yes' : 'No'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {st.kind === 'link' && (
                <div className="bg-white text-black px-3.5 py-2 rounded-xl shadow-2xl inline-flex items-center gap-1.5 text-xs font-extrabold">
                  <Link2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span className="max-w-[170px] truncate">{st.label}</span>
                </div>
              )}

              {st.kind === 'hashtag' && (
                <span className="inline-block px-3.5 py-1.5 rounded-xl bg-white text-[#EC4899] text-sm font-extrabold shadow-2xl">
                  {st.label}
                </span>
              )}

              {st.kind === 'countdown' && (
                <div className="bg-[#18181F]/95 border border-white/25 px-3.5 py-2.5 rounded-2xl shadow-2xl text-center min-w-[155px]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#FF6B2B] flex items-center justify-center gap-1">
                    <Timer className="w-3 h-3" />
                    Countdown
                  </p>
                  <p className="text-sm font-extrabold text-white mt-0.5">{st.label}</p>
                  <p className="text-[10px] text-[#9494A3]">{st.sublabel}</p>
                </div>
              )}

              {st.kind === 'emoji' && <span className="text-5xl drop-shadow-xl">{st.label}</span>}

              {st.kind === 'gif_pack' && (
                <span className="inline-block px-3.5 py-1.5 rounded-xl jovix-gradient text-white text-xs font-black tracking-wider shadow-2xl">
                  {st.label}
                </span>
              )}
            </div>
          ))}

          {/* Compact Draggable Music Sticker — renders chosen style (Cover Card or Text Badge); NO vinyl disc on photo/video */}
          {mediaPreview && musicName.trim() && musicDisplayMode === 'sticker' && musicStickerStyle !== 'hidden' && (
            <div
              onPointerDown={onMusicPointerDown}
              onPointerMove={onMusicPointerMove}
              onPointerUp={onMusicPointerUp}
              onPointerCancel={onMusicPointerUp}
              onDoubleClick={() => {
                const parts = musicName.split(' - ');
                setTrimmerDraft({
                  title: parts[0] || musicName,
                  artist: musicArtist || parts.slice(1).join(' - ') || 'Original audio',
                  url: musicUrlDraft,
                  artworkUrl: musicArtworkUrl,
                  audioFile,
                  initialTotalDuration: musicUrlDraft?.includes('apple.com') ? 30 : undefined,
                });
              }}
              style={{
                left: `${musicPos.x}%`,
                top: `${musicPos.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-20 touch-none cursor-grab active:cursor-grabbing"
            >
              {musicStickerStyle === 'text_badge' ? (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/25 text-white shadow-2xl max-w-[260px]">
                  <Music className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                  <span className="text-xs font-bold truncate">{musicName.split(' - ')[0]}</span>
                  <span className="text-[10px] text-white/70 truncate">
                    · {musicArtist || (musicName.includes(' - ') ? musicName.split(' - ').slice(1).join(' - ') : 'Original audio')}
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 bg-white text-black px-3 py-2 rounded-2xl shadow-2xl max-w-[230px]">
                  <span className="w-8 h-8 rounded-lg jovix-gradient overflow-hidden flex items-center justify-center text-white shrink-0">
                    {safeMediaUrl(musicArtworkUrl) ? (
                      <img
                        src={safeMediaUrl(musicArtworkUrl)!}
                        alt={musicName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Music className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold leading-tight truncate">{musicName.split(' - ')[0]}</p>
                    <p className="text-[10px] text-zinc-600 truncate">
                      {musicArtist || (musicName.includes(' - ') ? musicName.split(' - ').slice(1).join(' - ') : 'Original audio')}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Subtle background-audio pill when user picked Audio Only (Hidden Sticker) on media */}
          {mediaPreview && musicName.trim() && (musicDisplayMode === 'hidden' || musicStickerStyle === 'hidden') && (
            <div className="absolute top-14 left-3.5 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditorAudioMuted((m) => !m)}
                className="h-7 px-2.5 rounded-full bg-black/50 backdrop-blur-md text-[10px] font-semibold text-white/90 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {editorAudioMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3 text-[#EC4899]" />}
                <span>Audio only · {musicDurationSec}s</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const parts = musicName.split(' - ');
                  setTrimmerDraft({
                    title: parts[0] || musicName,
                    artist: musicArtist || parts.slice(1).join(' - ') || 'Original audio',
                    url: musicUrlDraft,
                    audioFile,
                  });
                }}
                className="h-7 px-2.5 rounded-full bg-black/50 backdrop-blur-md text-[10px] font-semibold text-[#FACC15] cursor-pointer"
              >
                Trim
              </button>
            </div>
          )}

          {/* Freely Draggable Location Chip */}
          {location.trim() && (
            <div
              onPointerDown={onLocationPointerDown}
              onPointerMove={onLocationPointerMove}
              onPointerUp={onLocationPointerUp}
              onPointerCancel={onLocationPointerUp}
              style={{
                left: `${locationPos.x}%`,
                top: `${locationPos.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-20 inline-flex items-center gap-1 text-xs font-semibold text-white bg-black/60 backdrop-blur-md border border-white/25 px-3 py-1.5 rounded-xl shadow-xl touch-none cursor-grab active:cursor-grabbing whitespace-nowrap select-none"
            >
              <MapPin className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
              <span>{location}</span>
            </div>
          )}

          {/* Freely Draggable Mention Chips */}
          {mentions.length > 0 && (
            <div
              onPointerDown={onMentionPointerDown}
              onPointerMove={onMentionPointerMove}
              onPointerUp={onMentionPointerUp}
              onPointerCancel={onMentionPointerUp}
              style={{
                left: `${mentionPos.x}%`,
                top: `${mentionPos.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-20 flex flex-wrap justify-center gap-1.5 max-w-[78%] touch-none cursor-grab active:cursor-grabbing select-none"
            >
              {mentions.map((u) => (
                <span
                  key={u}
                  className="text-xs font-semibold text-white bg-black/60 backdrop-blur-md border border-white/25 px-2.5 py-1 rounded-xl shadow-xl whitespace-nowrap"
                >
                  @{u}
                </span>
              ))}
            </div>
          )}

          {/* ============ 1. TEXT TOOL (`Aa`) PANEL ============ */}
          {activeTool === 'text' && (
            <div className="absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black/95 via-black/85 to-transparent pt-6 pb-3 px-3 space-y-3 animate-slide-up">
              <textarea
                rows={2}
                value={textOverlay}
                onChange={(e) => setTextOverlay(e.target.value)}
                placeholder="Start typing..."
                autoFocus
                className="w-full p-2.5 rounded-2xl bg-[#14141B]/90 border border-white/15 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#EC4899] resize-none text-center"
              />

              {/* Quick @Mention + Location shortcut pills */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTool('mention')}
                  className="h-7 px-3 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <AtSign className="w-3 h-3 text-[#FF6B2B]" />
                  <span>Mention</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPromptInput(location);
                    setStickerPrompt('location');
                  }}
                  className="h-7 px-3 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3 h-3 text-[#38BDF8]" />
                  <span>Location</span>
                </button>
                <span className="ml-auto text-[10px] text-white/55">Pinch or scroll to zoom</span>
              </div>

              {/* Font Style Pills: Signature, Editor, Poster, Bubble, Deco */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {FONT_STYLES.map((fs) => {
                  const selected = fontStyle === fs.id;
                  return (
                    <button
                      key={fs.id}
                      type="button"
                      onClick={() => setFontStyle(fs.id)}
                      className={`px-3.5 h-8 rounded-full text-xs shrink-0 cursor-pointer border transition-all ${fs.className} ${
                        selected
                          ? 'bg-white text-black border-white font-bold'
                          : 'bg-[#18181F] text-white border-[#2C2C38]'
                      }`}
                    >
                      {fs.label}
                    </button>
                  );
                })}
              </div>

              {/* Color Swatches + Color Wheel */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                <label
                  title="Custom color wheel"
                  className="relative w-7 h-7 rounded-full shrink-0 border-2 border-white/80 overflow-hidden cursor-pointer"
                  style={{
                    background:
                      'conic-gradient(#FF6B2B, #FACC15, #22C55E, #38BDF8, #8B5CF6, #EC4899, #FF6B2B)',
                  }}
                >
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                  />
                </label>
                {TEXT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setTextColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-7 h-7 rounded-full shrink-0 border-2 cursor-pointer transition-transform ${
                      textColor === hex ? 'border-white scale-110' : 'border-white/25'
                    }`}
                    aria-label={`Color ${hex}`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* ============ 2. STICKERS BOTTOM SHEET ============ */}
          {activeTool === 'stickers' && (
            <div className="absolute inset-x-0 bottom-0 z-40 h-[62%] rounded-t-3xl bg-[#0F0F13]/97 backdrop-blur-xl border-t border-[#282834] flex flex-col animate-slide-up">
              <div className="w-10 h-1 rounded-full bg-[#3A3A4A] mx-auto mt-2.5 mb-2 shrink-0" />
              <div className="px-4 pb-2.5 flex items-center gap-2 shrink-0">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#7A7A8C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={stickerSearch}
                    onChange={(e) => setStickerSearch(e.target.value)}
                    placeholder="Search stickers"
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#18181F] border border-[#2A2A38] text-xs text-white placeholder:text-[#7A7A8C] focus:outline-none focus:border-[#EC4899]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTool(null)}
                  className="text-xs font-semibold text-[#EC4899] px-1 cursor-pointer"
                >
                  Done
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-4">
                {/* Interactive Pill Sticker Chips Grid */}
                <div className="flex flex-wrap gap-2">
                  {filteredStickerChips.map((chip) => {
                    const Icon = chip.icon;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => openStickerChip(chip.id)}
                        className="h-9 px-3.5 rounded-full bg-white text-black text-xs font-bold inline-flex items-center gap-1.5 shadow cursor-pointer hover:scale-[1.02] transition-transform"
                      >
                        <Icon className={`w-3.5 h-3.5 ${chip.accent}`} />
                        <span>{chip.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* GIF / Mood Sticker Pack */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[#9494A3] uppercase tracking-wider">
                    GIFs &amp; Sticker packs
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {GIF_BADGE_PACK.map((label) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => addBadgeSticker(label, 'gif_pack')}
                        className="px-3 py-1.5 rounded-xl jovix-gradient text-white text-[11px] font-black tracking-wide cursor-pointer hover:opacity-90"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Emoji Pack */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[#9494A3] uppercase tracking-wider">
                    Emojis
                  </p>
                  <div className="grid grid-cols-8 gap-1.5">
                    {EMOJI_PACK.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => addBadgeSticker(emoji, 'emoji')}
                        className="aspect-square rounded-xl bg-[#18181F] hover:bg-[#242430] text-xl flex items-center justify-center cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============ 3. MUSIC BOTTOM SHEET ============ */}
          {activeTool === 'music' && (
            <div className="absolute inset-x-0 bottom-0 z-40 h-[62%] rounded-t-3xl bg-[#0F0F13]/97 backdrop-blur-xl border-t border-[#282834] flex flex-col animate-slide-up">
              <div className="w-10 h-1 rounded-full bg-[#3A3A4A] mx-auto mt-2.5 mb-2 shrink-0" />
              <div className="px-4 pb-2 flex items-center gap-2 shrink-0">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#7A7A8C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={musicSearch}
                    onChange={(e) => {
                      setMusicSearch(e.target.value);
                      if (musicTab === 'original' || musicTab === 'saved') setMusicTab('for_you');
                    }}
                    placeholder="Search Bollywood, Hindi, Punjabi, Pop..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#18181F] border border-[#2A2A38] text-xs text-white placeholder:text-[#7A7A8C] focus:outline-none focus:border-[#EC4899]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTool(null)}
                  className="text-xs font-semibold text-[#EC4899] px-1 cursor-pointer"
                >
                  Done
                </button>
              </div>

              {/* Music Tabs: For you, Trending, Saved, Original audio */}
              <div className="px-4 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {([
                  { id: 'for_you', label: 'For you' },
                  { id: 'trending', label: 'Trending' },
                  { id: 'saved', label: 'Saved' },
                  { id: 'original', label: 'Original audio' },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMusicTab(t.id)}
                    className={`h-8 px-3 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                      musicTab === t.id
                        ? 'bg-white text-black'
                        : 'bg-[#18181F] text-[#C2C2CE] border border-[#262632]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-2.5">
                {musicTab === 'original' ? (
                  <div className="space-y-3 pt-1">
                    <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl bg-[#18181F] border border-dashed border-[#3B3B4D] hover:border-[#EC4899] cursor-pointer text-center">
                      <div className="w-11 h-11 rounded-full jovix-gradient flex items-center justify-center text-white">
                        <Upload className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-semibold text-white">
                        {audioFile ? audioFile.name : 'Pick audio file from device storage'}
                      </p>
                      <p className="text-[11px] text-[#9494A3]">MP3, M4A, WAV — opens clip trimmer next</p>
                      <input type="file" accept="audio/*" onChange={handleAudioPick} className="sr-only" />
                    </label>
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={musicName}
                        onChange={(e) => setMusicName(e.target.value)}
                        placeholder="Track title..."
                        className="w-full h-10 px-3 rounded-xl bg-[#18181F] border border-[#2A2A38] text-xs text-white focus:outline-none focus:border-[#EC4899]"
                      />
                      <input
                        type="text"
                        value={musicArtist}
                        onChange={(e) => setMusicArtist(e.target.value)}
                        placeholder="Artist name (optional)"
                        className="w-full h-10 px-3 rounded-xl bg-[#18181F] border border-[#2A2A38] text-xs text-white focus:outline-none focus:border-[#EC4899]"
                      />
                      <button
                        type="button"
                        disabled={!musicName.trim()}
                        onClick={() => {
                          setTrimmerDraft({
                            title: musicName.trim(),
                            artist: musicArtist.trim() || 'Original audio',
                            url: musicUrlDraft,
                            artworkUrl: null,
                            audioFile,
                          });
                        }}
                        className="w-full h-10 rounded-xl jovix-gradient text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        Trim &amp; Style Clip
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Separate top option for Original Audio upload */}
                    <button
                      type="button"
                      onClick={() => setMusicTab('original')}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-[#18181F] hover:bg-[#20202B] border border-[#262632] text-left cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-lg bg-[#242432] flex items-center justify-center text-[#EC4899] shrink-0">
                        <Upload className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white">Original audio</p>
                        <p className="text-[11px] text-[#9494A3]">Upload MP3, M4A, or WAV from your device</p>
                      </div>
                    </button>

                    {tracksError && (
                      <p className="text-[11px] text-amber-300 px-1">{tracksError}</p>
                    )}

                    {tracksLoading ? (
                      <div className="py-10 flex flex-col items-center justify-center gap-2 text-[#9494A3]">
                        <Loader2 className="w-5 h-5 animate-spin text-[#EC4899]" />
                        <span className="text-xs">Loading real songs...</span>
                      </div>
                    ) : displayedTracks.length === 0 ? (
                      <div className="py-8 text-center space-y-1.5">
                        <Volume2 className="w-6 h-6 text-[#6E6E7F] mx-auto" />
                        <p className="text-xs font-semibold text-[#E4E4EC]">
                          {musicTab === 'saved' ? 'No saved tracks yet' : 'No matching songs found'}
                        </p>
                        <p className="text-[11px] text-[#9494A3]">
                          {musicTab === 'saved'
                            ? 'Bookmark any song to keep it here.'
                            : 'Try searching another song, singer, or movie.'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {displayedTracks.map((track) => {
                          const saved = isTrackSaved(track.key);
                          const art = safeMediaUrl(track.artworkUrl);
                          return (
                            <div
                              key={track.key}
                              className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#18181F]"
                            >
                              <button
                                type="button"
                                onClick={() => applyTrack(track)}
                                className="flex-1 flex items-center gap-3 text-left min-w-0 cursor-pointer"
                              >
                                <div className="w-10 h-10 rounded-lg jovix-gradient overflow-hidden flex items-center justify-center text-white shrink-0">
                                  {art ? (
                                    <img
                                      src={art}
                                      alt={track.title}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <Music className="w-4 h-4" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-white truncate">{track.title}</p>
                                  <p className="text-[11px] text-[#9494A3] truncate">{track.artist}</p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleSaveTrack(track)}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-[#9494A3] hover:text-white cursor-pointer"
                                aria-label="Bookmark track"
                              >
                                <Bookmark
                                  className={`w-4 h-4 ${saved ? 'fill-[#EC4899] text-[#EC4899]' : ''}`}
                                />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ============ 4. EFFECTS MODAL BOTTOM SHEET ============ */}
          {activeTool === 'effects' && (
            <div className="absolute inset-x-0 bottom-0 z-40 rounded-t-3xl bg-[#0F0F13]/95 backdrop-blur-xl border-t border-[#282834] px-4 pt-3 pb-5 space-y-3 animate-slide-up">
              <div className="flex items-center justify-center gap-2">
                {([
                  { id: 'for_you', label: 'For you' },
                  { id: 'spotlight', label: 'Spotlight' },
                  { id: 'film', label: 'Film Effect' },
                ] as const).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setEffectCategory(cat.id)}
                    className={`h-8 px-3.5 rounded-full text-xs font-semibold cursor-pointer ${
                      effectCategory === cat.id
                        ? 'bg-white text-black'
                        : 'bg-[#18181F] text-[#C2C2CE]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setEffectDraft('none')}
                  className={`w-24 shrink-0 p-2 rounded-2xl border text-center cursor-pointer ${
                    effectDraft === 'none'
                      ? 'border-white bg-[#1D1D28]'
                      : 'border-[#262632] bg-[#14141B]'
                  }`}
                >
                  <div className="w-12 h-12 mx-auto rounded-xl bg-[#242430] flex items-center justify-center text-[#9494A3]">
                    <X className="w-5 h-5" />
                  </div>
                  <p className="text-[11px] font-semibold text-white mt-1.5">None</p>
                  <p className="text-[9px] text-[#9494A3] truncate">Original</p>
                </button>

                {shownEffectCards.map((card) => {
                  const active = effectDraft === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setEffectDraft(card.id)}
                      className={`w-28 shrink-0 p-2 rounded-2xl border text-center cursor-pointer transition-all ${
                        active
                          ? 'border-[#EC4899] bg-[#1D1322]'
                          : 'border-[#262632] bg-[#14141B]'
                      }`}
                    >
                      <div className={`w-12 h-12 mx-auto rounded-xl overflow-hidden bg-gradient-to-br ${card.swatch}`}>
                        {mediaPreview && !isVideo && (
                          <img
                            src={mediaPreview}
                            alt={card.name}
                            className={`w-full h-full object-cover ${card.className}`}
                          />
                        )}
                      </div>
                      <p className="text-[11px] font-bold text-white mt-1.5 truncate">{card.name}</p>
                      <p className="text-[9px] text-[#9494A3] truncate">{card.tagline}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============ 5. FILTERS CAROUSEL (CIRCULAR BUBBLES) ============ */}
          {activeTool === 'filters' && (
            <div className="absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black/95 via-black/75 to-transparent pt-8 pb-5 px-3 animate-slide-up">
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar px-1">
                {FILTER_PRESETS.map((preset) => {
                  const active = filterName === preset.name;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setFilterName(preset.name)}
                      className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <div
                        className={`w-14 h-14 rounded-full overflow-hidden p-[2px] transition-transform ${
                          active ? 'bg-white scale-110' : 'bg-white/25'
                        }`}
                      >
                        <div className={`w-full h-full rounded-full overflow-hidden bg-gradient-to-br ${preset.previewBg}`}>
                          {mediaPreview && !isVideo && (
                            <img
                              src={mediaPreview}
                              alt={preset.name}
                              className={`w-full h-full object-cover ${preset.className}`}
                            />
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-semibold whitespace-nowrap ${
                          active ? 'text-white' : 'text-white/65'
                        }`}
                      >
                        {preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mention Panel */}
          {activeTool === 'mention' && (
            <div className="absolute inset-x-3 bottom-3 z-40 rounded-2xl bg-[#0F0F13]/95 backdrop-blur-md border border-[#2C2C38] p-3.5 space-y-2.5 animate-slide-up max-h-[50%] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F5F5F7]">Mention people</span>
                <button
                  type="button"
                  onClick={() => setActiveTool(null)}
                  className="text-xs font-semibold text-[#EC4899] cursor-pointer"
                >
                  Done
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#6E6E7F] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={mentionQuery}
                  onChange={(e) => setMentionQuery(e.target.value)}
                  placeholder="Search @username..."
                  autoFocus
                  className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#18181F] border border-[#2C2C38] text-xs text-white focus:outline-none focus:border-[#EC4899]"
                />
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1">
                {mentionResults.length === 0 ? (
                  <p className="text-xs text-[#9494A3] text-center py-3">No profiles found.</p>
                ) : (
                  mentionResults.map((p) => {
                    const tagged = mentions.includes(p.username);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleMention(p.username)}
                        className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-[#1C1C26] cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar src={p.avatar_url} username={p.username} size={28} />
                          <span className="text-xs font-semibold text-white truncate">@{p.username}</span>
                        </div>
                        {tagged && <Check className="w-4 h-4 text-[#EC4899] shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Freehand Draw Panel */}
          {activeTool === 'draw' && (
            <div className="absolute inset-x-3 bottom-3 z-40 rounded-2xl bg-[#0F0F13]/95 backdrop-blur-md border border-[#2C2C38] p-3.5 space-y-2.5 animate-slide-up">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F5F5F7]">Draw</span>
                <button
                  type="button"
                  onClick={() => setActiveTool(null)}
                  className="text-xs font-semibold text-[#EC4899] cursor-pointer"
                >
                  Done
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {TEXT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBrushColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full shrink-0 border-2 cursor-pointer ${
                        brushColor === hex ? 'border-white scale-110' : 'border-white/25'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={undoDraw}
                    disabled={strokeHistory.length === 0}
                    className="w-8 h-8 rounded-lg bg-[#18181F] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    aria-label="Undo stroke"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={clearDraw}
                    className="w-8 h-8 rounded-lg bg-[#18181F] text-rose-400 flex items-center justify-center cursor-pointer"
                    aria-label="Clear drawing"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#C2C2CE]">
                <span>Brush</span>
                <input
                  type="range"
                  min={2}
                  max={18}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="flex-1 accent-[#EC4899]"
                />
              </label>
            </div>
          )}

          {/* Mini Config Modal for Interactive Stickers */}
          {stickerPrompt && (
            <div
              className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
              onClick={() => setStickerPrompt(null)}
            >
              <form
                onSubmit={confirmStickerPrompt}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs bg-[#14141B] border border-[#2C2C38] rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white capitalize">
                    {stickerPrompt.replace('_', ' ')} sticker
                  </h4>
                  <button type="button" onClick={() => setStickerPrompt(null)} className="text-[#9494A3] cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  autoFocus
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder={
                    stickerPrompt === 'location'
                      ? 'City or venue...'
                      : stickerPrompt === 'link'
                      ? 'https://...'
                      : stickerPrompt === 'hashtag'
                      ? 'hashtag'
                      : stickerPrompt === 'poll'
                      ? 'Ask a Yes/No question...'
                      : stickerPrompt === 'questions'
                      ? 'Ask me anything...'
                      : stickerPrompt === 'countdown'
                      ? 'Event name...'
                      : 'Add your prompt...'
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#0B0B0F] border border-[#2C2C38] text-xs text-white focus:outline-none focus:border-[#EC4899]"
                />
                {(stickerPrompt === 'link' || stickerPrompt === 'countdown') && (
                  <input
                    type="text"
                    value={promptSubInput}
                    onChange={(e) => setPromptSubInput(e.target.value)}
                    placeholder={
                      stickerPrompt === 'link'
                        ? 'Custom button label (optional)'
                        : 'Date/time text (e.g. Friday 8 PM)'
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#0B0B0F] border border-[#2C2C38] text-xs text-white focus:outline-none focus:border-[#EC4899]"
                  />
                )}
                <button
                  type="submit"
                  className="w-full h-10 rounded-xl jovix-gradient text-white text-xs font-bold cursor-pointer"
                >
                  Place on story
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Bottom Caption + Your Story / Close Friends Pill Bar */}
        <div className="bg-[#07070A] border-t border-[#1D1D26] px-3.5 pt-2.5 pb-3.5 pb-safe space-y-2.5">
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Add a caption..."
            className="w-full h-10 px-4 rounded-full bg-[#18181F] border border-[#262632] text-sm text-white placeholder:text-[#7A7A8C] focus:outline-none focus:border-[#EC4899]"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={(!mediaFile && !reshareItem && !musicName.trim()) || publishing !== null}
              onClick={() => handlePublish('public')}
              className="h-11 px-4 rounded-full bg-[#1F1F29] hover:bg-[#2A2A36] border border-[#323242] text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {publishing === 'public' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Avatar src={currentProfile?.avatar_url} username={currentProfile?.username} size={22} />
                  <span>Your story</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={(!mediaFile && !reshareItem && !musicName.trim()) || publishing !== null}
              onClick={() => handlePublish('close_friends')}
              className="h-11 px-4 rounded-full bg-[#122618] hover:bg-[#193321] border border-[#22C55E]/40 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {publishing === 'close_friends' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#22C55E]" />
              ) : (
                <>
                  <span className="w-5 h-5 rounded-full bg-[#22C55E] flex items-center justify-center shrink-0">
                    <Star className="w-3 h-3 text-white fill-white" />
                  </span>
                  <span>Close Friends</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Full-screen Interactive Music Clip Trimmer Overlay */}
        {trimmerDraft && (
          <StoryMusicTrimmer
            draft={trimmerDraft}
            hasMedia={Boolean(mediaPreview || reshareItem)}
            mediaPreview={mediaPreview}
            isVideo={isVideo}
            mediaFxClasses={mediaFxClasses}
            initialStyle={musicStickerStyle}
            initialStartSec={musicStartSec}
            initialDurationSec={musicDurationSec}
            onCancel={() => setTrimmerDraft(null)}
            onDone={(res) => {
              const combined =
                res.artist && res.artist !== 'Original audio'
                  ? `${res.title} - ${res.artist}`
                  : res.title;
              setMusicName(combined);
              setMusicArtist(res.artist);
              setMusicUrlDraft(res.url);
              setMusicArtworkUrl(res.artworkUrl || null);
              setAudioFile(res.audioFile);
              setMusicStickerStyle(res.stickerStyle);
              setMusicDisplayMode(res.stickerStyle === 'hidden' ? 'hidden' : 'sticker');
              setMusicStartSec(res.startSec);
              setMusicDurationSec(res.durationSec);
              setTrimmerDraft(null);
              setActiveTool(null);
              onToast(
                res.stickerStyle === 'hidden'
                  ? `Audio added (${res.durationSec}s clip · hidden sticker)`
                  : `Attached ${res.durationSec}s clip: ${res.title}`
              );
            }}
          />
        )}

        {/* In-App Live Camera Overlay */}
        {cameraOpen && (
          <LiveCameraModal
            mode="photo_and_video"
            onClose={() => setCameraOpen(false)}
            onCaptured={(file, capturedVideo) => {
              setReshareItem(null);
              setMediaFile(file);
              setMediaPreview(URL.createObjectURL(file));
              setIsVideo(capturedVideo);
              setCameraOpen(false);
            }}
          />
        )}
      </div>
    </div>
  );
}
