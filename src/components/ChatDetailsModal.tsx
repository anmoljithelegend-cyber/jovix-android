import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  User,
  Search,
  Bell,
  BellOff,
  Palette,
  ChevronRight,
  Check,
  Film,
  Image as ImageIcon,
  Ban,
  X,
  Play,
} from 'lucide-react';
import {
  CHAT_THEMES,
  parseSharedImageUrl,
  type ChatTheme,
  type ChatThemeId,
} from '../lib/chatThemes';
import { parseSharedVideoMessage, type ParsedSharedVideoMessage } from '../lib/helpers';
import type { MessageRow, Post, Profile, Reel } from '../types/database';
import { Avatar } from './JovixPrimitives';

interface ChatDetailsModalProps {
  peer: Profile;
  messages: MessageRow[];
  reels: Reel[];
  posts: Post[];
  currentTheme: ChatTheme;
  isMuted: boolean;
  isBlockedByMe: boolean;
  isBlockedMe: boolean;
  onClose: () => void;
  onOpenProfile: (peerId: string) => void;
  onStartSearch: () => void;
  onToggleMute: () => void;
  onSelectTheme: (themeId: ChatThemeId) => Promise<void>;
  onOpenVideo: (card: ParsedSharedVideoMessage) => void;
  onRequestBlock: () => void;
  onUnblock: () => Promise<void>;
}

type SharedMediaItem =
  | { id: string; kind: 'video'; createdAt: string; card: ParsedSharedVideoMessage }
  | { id: string; kind: 'image'; createdAt: string; url: string };

export function ChatDetailsModal({
  peer,
  messages,
  reels,
  posts,
  currentTheme,
  isMuted,
  isBlockedByMe,
  isBlockedMe,
  onClose,
  onOpenProfile,
  onStartSearch,
  onToggleMute,
  onSelectTheme,
  onOpenVideo,
  onRequestBlock,
  onUnblock,
}: ChatDetailsModalProps) {
  const [themeSheetOpen, setThemeSheetOpen] = useState(false);
  const [savingThemeId, setSavingThemeId] = useState<ChatThemeId | null>(null);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  const sharedMedia: SharedMediaItem[] = useMemo(() => {
    const items: SharedMediaItem[] = [];
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      const video = parseSharedVideoMessage(m.content, reels, posts);
      if (video) {
        items.push({ id: `${m.id}-v`, kind: 'video', createdAt: m.created_at, card: video });
        continue;
      }
      const imgUrl = parseSharedImageUrl(m.content);
      if (imgUrl) {
        items.push({ id: `${m.id}-i`, kind: 'image', createdAt: m.created_at, url: imgUrl });
      }
    }
    return items;
  }, [messages, reels, posts]);

  const handleChooseTheme = async (themeId: ChatThemeId) => {
    if (savingThemeId) return;
    setSavingThemeId(themeId);
    try {
      await onSelectTheme(themeId);
      setThemeSheetOpen(false);
    } finally {
      setSavingThemeId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[105] bg-[#050507] flex flex-col overflow-hidden animate-slide-up">
      {/* Top Bar */}
      <div className="shrink-0 flex items-center gap-3 px-4 h-[56px] border-b border-[#1D1D26] bg-[#050507]/95 backdrop-blur-md pt-safe">
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer"
          aria-label="Back to chat"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-bold text-[#F5F5F7] truncate">Details</h2>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 pt-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="max-w-md mx-auto space-y-6">
          {/* Large Centered Avatar + Identity */}
          <div className="flex flex-col items-center text-center">
            <Avatar src={peer.avatar_url} username={peer.username} size={96} ring />
            <h3 className="text-lg font-extrabold text-white mt-3.5">
              {peer.full_name || peer.username}
            </h3>
            <p className="text-sm text-[#9494A3] mt-0.5">@{peer.username}</p>
          </div>

          {/* 3 Circular Quick-Action Buttons: Profile, Search, Mute */}
          <div className="grid grid-cols-3 gap-3 max-w-[290px] mx-auto">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile(peer.id);
              }}
              className="flex flex-col items-center gap-2 group cursor-pointer"
            >
              <span className="w-12 h-12 rounded-full bg-[#15151D] border border-[#262632] group-hover:bg-[#1E1E29] flex items-center justify-center text-white transition-colors">
                <User className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium text-[#E4E4EC]">Profile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onStartSearch();
              }}
              className="flex flex-col items-center gap-2 group cursor-pointer"
            >
              <span className="w-12 h-12 rounded-full bg-[#15151D] border border-[#262632] group-hover:bg-[#1E1E29] flex items-center justify-center text-white transition-colors">
                <Search className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium text-[#E4E4EC]">Search</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="flex flex-col items-center gap-2 group cursor-pointer"
            >
              <span
                className={`w-12 h-12 rounded-full border flex items-center justify-center transition-colors ${
                  isMuted
                    ? 'bg-[#2A1525] border-[#EC4899]/50 text-[#EC4899]'
                    : 'bg-[#15151D] border-[#262632] group-hover:bg-[#1E1E29] text-white'
                }`}
              >
                {isMuted ? <BellOff className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
              </span>
              <span className="text-xs font-medium text-[#E4E4EC]">
                {isMuted ? 'Muted' : 'Mute'}
              </span>
            </button>
          </div>

          {/* Theme Picker Row */}
          <div className="bg-[#0F0F15] border border-[#1E1E28] rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setThemeSheetOpen(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#161620] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className="w-9 h-9 rounded-full shrink-0 border-2 border-white/25 shadow-md"
                  style={{ background: currentTheme.swatchBackground }}
                  aria-hidden="true"
                />
                <div className="text-left min-w-0">
                  <p className="text-sm font-semibold text-white">Theme</p>
                  <p className="text-xs text-[#9494A3] truncate">{currentTheme.name}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[#9494A3] shrink-0">
                <Palette className="w-4 h-4" />
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          </div>

          {/* Shared Media Grid */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#EC4899]" />
                <span>Shared media</span>
              </h4>
              <span className="text-xs text-[#9494A3] tabular-nums">
                {sharedMedia.length} {sharedMedia.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {sharedMedia.length === 0 ? (
              <div className="bg-[#0F0F15] border border-[#1E1E28] rounded-2xl py-10 px-4 text-center">
                <ImageIcon className="w-6 h-6 text-[#5B5B6B] mx-auto mb-2" />
                <p className="text-xs font-medium text-[#9494A3]">
                  Photos and shared reels from this conversation will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl overflow-hidden">
                {sharedMedia.map((item) =>
                  item.kind === 'video' ? (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenVideo(item.card)}
                      className="relative aspect-square bg-[#0E0E14] overflow-hidden group cursor-pointer"
                      aria-label="Open shared reel or video"
                    >
                      <video
                        src={item.card.videoUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/25 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                        <span className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white">
                          <Play className="w-3.5 h-3.5 ml-0.5 fill-white" />
                        </span>
                      </div>
                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-md bg-black/60 flex items-center justify-center text-white">
                        <Film className="w-3 h-3" />
                      </span>
                    </button>
                  ) : (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPreviewPhotoUrl(item.url)}
                      className="relative aspect-square bg-[#0E0E14] overflow-hidden cursor-pointer"
                      aria-label="Preview shared photo"
                    >
                      <img
                        src={item.url}
                        alt="Shared in chat"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover hover:scale-105 transition-transform"
                      />
                    </button>
                  )
                )}
              </div>
            )}
          </section>

          {/* Block / Unblock Action */}
          <div className="bg-[#0F0F15] border border-[#1E1E28] rounded-2xl overflow-hidden">
            {isBlockedByMe ? (
              <button
                type="button"
                onClick={async () => {
                  await onUnblock();
                  onClose();
                }}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-left text-sm font-semibold text-[#F5F5F7] hover:bg-[#161620] cursor-pointer"
              >
                <Ban className="w-4 h-4 text-[#9494A3]" />
                <span>Unblock @{peer.username}</span>
              </button>
            ) : !isBlockedMe ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestBlock();
                }}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-left text-sm font-semibold text-[#EF4444] hover:bg-[#231015] cursor-pointer"
              >
                <Ban className="w-4 h-4" />
                <span>Block @{peer.username}</span>
              </button>
            ) : (
              <p className="px-4 py-3.5 text-xs text-[#9494A3]">
                This conversation is currently unavailable.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 8-Theme Bottom Sheet Picker */}
      {themeSheetOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-end justify-center"
          onClick={() => setThemeSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0F0F15] border-t border-x border-[#262632] rounded-t-3xl max-h-[82dvh] flex flex-col animate-slide-up overflow-hidden"
          >
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#1D1D26] shrink-0">
              <div>
                <h3 className="text-base font-bold text-white">Chat Theme</h3>
                <p className="text-xs text-[#9494A3]">Synced in real time for both of you</p>
              </div>
              <button
                type="button"
                onClick={() => setThemeSheetOpen(false)}
                className="w-9 h-9 rounded-full bg-[#191922] flex items-center justify-center text-[#9494A3] hover:text-white cursor-pointer"
                aria-label="Close theme picker"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 pb-[max(20px,env(safe-area-inset-bottom))] space-y-1.5">
              {CHAT_THEMES.map((theme) => {
                const selected = theme.id === currentTheme.id;
                const busy = savingThemeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    disabled={Boolean(savingThemeId)}
                    onClick={() => handleChooseTheme(theme.id)}
                    className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                      selected
                        ? 'bg-[#1A1A26] border border-white/20'
                        : 'hover:bg-[#161620] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className="w-11 h-11 rounded-full shrink-0 border-2 border-white/25 shadow-lg relative overflow-hidden"
                        style={{ background: theme.swatchBackground }}
                      >
                        <span
                          className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 rounded-full border border-black/30"
                          style={{ background: theme.senderBubbleBackground }}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{theme.name}</p>
                        <p className="text-xs text-[#9494A3] truncate">{theme.subtitle}</p>
                      </div>
                    </div>
                    {busy ? (
                      <span className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin shrink-0" />
                    ) : selected ? (
                      <span className="w-6 h-6 rounded-full jovix-gradient flex items-center justify-center text-white shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Shared Photo Preview */}
      {previewPhotoUrl && (
        <div
          className="fixed inset-0 z-[130] bg-black/95 flex items-center justify-center p-4"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewPhotoUrl(null)}
            className="absolute top-4 left-4 mt-safe w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25 cursor-pointer"
            aria-label="Close photo preview"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewPhotoUrl}
            alt="Shared photo preview"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88dvh] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
