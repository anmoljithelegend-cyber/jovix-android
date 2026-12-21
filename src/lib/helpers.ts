import type { FilterPreset, StoryOverlaysLayout } from '../types/database';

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

