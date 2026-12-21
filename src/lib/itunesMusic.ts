import { safeMediaUrl } from './helpers';

export interface ItunesTrack {
  id: string;
  key: string;
  title: string;
  artist: string;
  artworkUrl: string | null;
  previewUrl: string;
  durationSec: number;
}

interface ItunesApiRow {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
}

interface ItunesApiResponse {
  results?: ItunesApiRow[];
}

export const DEFAULT_MUSIC_QUERY = 'arijit singh bollywood';
export const TRENDING_MUSIC_QUERY = 'hindi punjabi pop hits';

const queryCache = new Map<string, ItunesTrack[]>();

export async function searchItunesSongs(
  query: string,
  limit = 25,
  signal?: AbortSignal
): Promise<ItunesTrack[]> {
  const trimmed = query.trim();
  const effectiveQuery = trimmed || DEFAULT_MUSIC_QUERY;
  const cacheKey = `${effectiveQuery.toLowerCase()}::${limit}`;
  const cached = queryCache.get(cacheKey);
  if (cached && cached.length > 0) return cached;

  const url =
    trimmed.length === 0
      ? `https://itunes.apple.com/search?term=arijit+singh+bollywood&media=music&entity=song&limit=${limit}`
      : `https://itunes.apple.com/search?term=${encodeURIComponent(trimmed)}&media=music&entity=song&limit=${limit}`;

  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`iTunes Search failed (${res.status})`);
  }
  const json = (await res.json()) as ItunesApiResponse;
  const rows = Array.isArray(json.results) ? json.results : [];

  const tracks: ItunesTrack[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const title = row.trackName?.trim();
    const artist = row.artistName?.trim() || 'Unknown artist';
    const preview = safeMediaUrl(row.previewUrl);
    if (!title || !preview) continue;

    const key = `${title.toLowerCase()} - ${artist.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const rawArt = row.artworkUrl100
      ? row.artworkUrl100.replace('100x100bb', '300x300bb')
      : null;

    tracks.push({
      id: String(row.trackId || key),
      key,
      title,
      artist,
      artworkUrl: safeMediaUrl(rawArt),
      previewUrl: preview,
      // iTunes previewUrl MP3 streams are ~30 seconds
      durationSec: 30,
    });
  }

  if (tracks.length > 0) {
    queryCache.set(cacheKey, tracks);
  }
  return tracks;
}
