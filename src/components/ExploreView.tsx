import React, { useEffect, useState } from 'react';
import { Search, Film, Compass, Loader2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getFilterClass, safeMediaUrl } from '../lib/helpers';
import type { Post, Profile, Reel } from '../types/database';
import { Avatar, EmptyState } from './JovixPrimitives';

interface ExploreViewProps {
  posts: Post[];
  reels: Reel[];
  loading: boolean;
  blockedUserIds?: Set<string>;
  onOpenProfile: (usernameOrId: string, byUsername?: boolean) => void;
  onOpenReels: () => void;
  onOpenPostModal: (post: Post) => void;
  onOpenCreate: (mode: 'post') => void;
}

export function ExploreView({
  posts,
  reels,
  loading,
  blockedUserIds,
  onOpenProfile,
  onOpenReels,
  onOpenPostModal,
  onOpenCreate,
}: ExploreViewProps) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setUsers([]);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`)
        .limit(20);
      if (active) {
        const list = ((data || []) as Profile[]).filter(
          (u) => !blockedUserIds?.has(u.id)
        );
        setUsers(list);
        setSearching(false);
      }
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, blockedUserIds]);

  const publicPosts = posts.filter(
    (p) => !p.profile?.is_private && !blockedUserIds?.has(p.user_id)
  );
  const publicReels = reels.filter(
    (r) => !r.profile?.is_private && !blockedUserIds?.has(r.user_id)
  );

  type ExploreTile =
    | { kind: 'post'; id: string; url: string; mediaType: 'image' | 'video'; filter?: string | null; post: Post }
    | { kind: 'reel'; id: string; url: string; mediaType: 'video'; filter?: string | null };

  const tiles: ExploreTile[] = [
    ...publicPosts.map((p) => ({
      kind: 'post' as const,
      id: `p-${p.id}`,
      url: p.media_url,
      mediaType: p.media_type,
      filter: p.filter_name,
      post: p,
    })),
    ...publicReels.map((r) => ({
      kind: 'reel' as const,
      id: `r-${r.id}`,
      url: r.video_url,
      mediaType: 'video' as const,
      filter: r.filter_name,
    })),
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-5 pb-24 lg:pb-12">
      {/* Search Bar */}
      <div className="relative mb-6">
        <Search className="w-4 h-4 text-[#6E6E7F] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people by username or name..."
          className="w-full h-12 pl-11 pr-10 rounded-2xl bg-[#0F0F13] border border-[#24242E] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899] transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[#9494A3] hover:text-[#F5F5F7] cursor-pointer"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Live Search Results */}
      {query.trim() ? (
        <div className="space-y-2">
          {searching ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-[#9494A3]" />
            </div>
          ) : users.length === 0 ? (
            <p className="text-sm text-[#9494A3] text-center py-12">
              No profiles matching &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            users.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onOpenProfile(u.id, false)}
                className="w-full flex items-center gap-3 p-3 rounded-2xl bg-[#0F0F13] border border-[#1F1F29] hover:border-[#343442] text-left cursor-pointer transition-colors"
              >
                <Avatar src={u.avatar_url} username={u.username} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#F5F5F7] truncate">{u.username}</p>
                  <p className="text-xs text-[#9494A3] truncate">
                    {u.full_name || 'Jovix creator'}
                    {u.is_private ? ' · Private' : ''}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      ) : loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-[#9494A3]" />
        </div>
      ) : tiles.length === 0 ? (
        <EmptyState
          icon={<Compass className="w-6 h-6" />}
          title="Nothing to explore yet"
          description="Public posts and reels uploaded to Jovix will appear here in a clean 3-column grid."
          ctaLabel="Share a post"
          onCta={() => onOpenCreate('post')}
        />
      ) : (
        <div className="grid grid-cols-3 gap-1 sm:gap-2">
          {tiles.map((tile) => {
            const src = safeMediaUrl(tile.url);
            const filterClass = getFilterClass(tile.filter);
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  if (tile.kind === 'post') onOpenPostModal(tile.post);
                  else onOpenReels();
                }}
                className="relative aspect-square bg-[#0F0F13] overflow-hidden rounded-sm sm:rounded-xl group cursor-pointer"
              >
                {src && tile.mediaType === 'video' ? (
                  <video
                    src={src}
                    muted
                    playsInline
                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${filterClass}`}
                  />
                ) : src ? (
                  <img
                    src={src}
                    alt="Explore item"
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${filterClass}`}
                  />
                ) : null}
                {(tile.kind === 'reel' || tile.mediaType === 'video') && (
                  <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/55 flex items-center justify-center text-white">
                    <Film className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
