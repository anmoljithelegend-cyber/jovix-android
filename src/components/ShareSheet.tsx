import React, { useEffect, useState } from 'react';
import { X, Search, Send, Share2, Check, Loader2, PlusCircle, Film } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { shareContent, shareVideoFile, formatError, safeMediaUrl } from '../lib/helpers';
import type { Profile, StoryReshareCard } from '../types/database';
import { Avatar } from './JovixPrimitives';

interface ShareSheetProps {
  title: string;
  shareText: string;
  shareUrl?: string;
  mediaType?: 'image' | 'video';
  currentUserId: string;
  reshareItem?: StoryReshareCard | null;
  onAddToStory?: (item: StoryReshareCard) => void;
  onClose: () => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

export function ShareSheet({
  title,
  shareText,
  shareUrl,
  mediaType,
  currentUserId,
  reshareItem,
  onAddToStory,
  onClose,
  onToast,
}: ShareSheetProps) {
  const [query, setQuery] = useState('');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [preparingVideo, setPreparingVideo] = useState(false);

  const isVideoShare =
    Boolean(shareUrl) &&
    (mediaType === 'video' ||
      reshareItem?.mediaType === 'video' ||
      reshareItem?.kind === 'reel' ||
      /\.(mp4|mov|webm|m4v)(\?|$)/i.test(shareUrl || ''));

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        let req = supabase.from('profiles').select('*').neq('id', currentUserId).limit(20);
        const q = query.trim();
        if (q) {
          req = req.or(`username.ilike.%${q}%,full_name.ilike.%${q}%`);
        }
        const { data, error } = await req;
        if (error) throw error;
        if (active) setProfiles((data || []) as Profile[]);
      } catch (err) {
        if (active) onToast(formatError(err), 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [query, currentUserId, onToast]);

  const sendViaDm = async (recipient: Profile) => {
    if (sendingId || sentIds.has(recipient.id)) return;
    setSendingId(recipient.id);
    try {
      let messageBody: string;
      if (isVideoShare && shareUrl) {
        const creatorHandle = reshareItem?.creatorUsername?.replace(/^@/, '');
        const kindLabel = reshareItem?.kind === 'reel' ? 'reel' : 'video';
        const header = creatorHandle
          ? `Shared a ${kindLabel} by @${creatorHandle}`
          : shareText.trim() || `Shared a ${kindLabel}`;
        const caption = reshareItem?.caption?.trim();
        messageBody = caption
          ? `${header}\n${caption}\n${shareUrl}`
          : `${header}\n${shareUrl}`;
      } else {
        messageBody = shareUrl ? `${shareText}\n${shareUrl}` : shareText;
      }
      const { error } = await supabase.from('messages').insert({
        sender_id: currentUserId,
        receiver_id: recipient.id,
        content: messageBody,
        is_read: false,
      });
      if (error) throw error;
      setSentIds((prev) => new Set(prev).add(recipient.id));
      onToast(`Sent to @${recipient.username}`);
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setSendingId(null);
    }
  };

  const handleSystemShare = async () => {
    if (isVideoShare && shareUrl) {
      if (preparingVideo) return;
      setPreparingVideo(true);
      try {
        const result = await shareVideoFile(
          shareUrl,
          'Watch on Jovix',
          shareText,
          'jovix_shared_reel.mp4'
        );
        if (result.status === 'shared-file') {
          onToast('Video file ready to share');
        } else if (result.status === 'shared-link') {
          onToast('Shared link (browser does not support file sharing)');
        } else if (result.status === 'failed') {
          onToast(result.message, 'error');
        }
      } finally {
        setPreparingVideo(false);
      }
      return;
    }

    const ok = await shareContent(title, shareText, shareUrl);
    onToast(ok ? 'Link ready to share' : 'Could not share right now', ok ? 'info' : 'error');
  };

  const handleLinkFallbackShare = async () => {
    const ok = await shareContent(title, shareText, shareUrl);
    onToast(ok ? 'Link ready to share' : 'Could not share right now', ok ? 'info' : 'error');
  };

  return (
    <div
      className="fixed inset-0 z-[105] bg-black/70 backdrop-blur-sm flex items-end lg:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#0F0F13] border border-[#24242E] rounded-t-3xl lg:rounded-2xl flex flex-col max-h-[78vh] animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#343442] mx-auto mt-3 lg:hidden" />
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#24242E]">
          <h3 className="text-sm font-semibold text-[#F5F5F7]">Share</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#9494A3] hover:text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {reshareItem && onAddToStory && (
          <div className="px-4 pt-3 pb-2 border-b border-[#24242E]">
            <button
              type="button"
              onClick={() => onAddToStory(reshareItem)}
              className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-[#18181F] hover:bg-[#22222E] border border-[#2C2C38] hover:border-[#EC4899]/60 transition-all cursor-pointer text-left"
            >
              <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-black shrink-0 border border-white/10">
                {safeMediaUrl(reshareItem.mediaUrl) && reshareItem.mediaType === 'video' ? (
                  <video
                    src={safeMediaUrl(reshareItem.mediaUrl) || undefined}
                    muted
                    playsInline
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
                {reshareItem.kind === 'reel' && (
                  <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 flex items-center justify-center text-white">
                    <Film className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[#F5F5F7]">Add to story</p>
                <p className="text-xs text-[#9494A3] truncate">
                  Share @{reshareItem.creatorUsername}&apos;s {reshareItem.kind} with stickers &amp; music
                </p>
              </div>
              <span className="w-9 h-9 rounded-full jovix-gradient flex items-center justify-center text-white shrink-0">
                <PlusCircle className="w-5 h-5" />
              </span>
            </button>
          </div>
        )}

        <div className="px-4 py-3 border-b border-[#24242E]">
          <div className="relative">
            <Search className="w-4 h-4 text-[#656575] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people to send via DM..."
              className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 min-h-[180px]">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-[#9494A3]" />
            </div>
          ) : profiles.length === 0 ? (
            <p className="text-sm text-[#9494A3] text-center py-8">No matching accounts found.</p>
          ) : (
            profiles.map((p) => {
              const isSent = sentIds.has(p.id);
              const isSending = sendingId === p.id;
              return (
                <div key={p.id} className="flex items-center justify-between gap-3 py-1.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={p.avatar_url} username={p.username} size={40} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F5F5F7] truncate">{p.username}</p>
                      {p.full_name && (
                        <p className="text-xs text-[#9494A3] truncate">{p.full_name}</p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => sendViaDm(p)}
                    disabled={isSent || isSending}
                    className={`h-9 px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                      isSent
                        ? 'bg-[#1C1C26] text-emerald-300 border border-[#2E2E3A]'
                        : 'jovix-gradient text-white hover:opacity-95'
                    }`}
                  >
                    {isSending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isSent ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Sent</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Send</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-[#24242E] pb-safe space-y-2">
          <button
            type="button"
            disabled={preparingVideo}
            onClick={handleSystemShare}
            className={`w-full h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-75 ${
              isVideoShare
                ? 'jovix-gradient text-white hover:opacity-95'
                : 'bg-[#18181F] border border-[#2C2C38] hover:border-[#EC4899]/50 text-[#F5F5F7]'
            }`}
          >
            {preparingVideo ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Preparing video...</span>
              </>
            ) : isVideoShare ? (
              <>
                <Film className="w-4 h-4" />
                <span>Share Video File</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                <span>Share link</span>
              </>
            )}
          </button>

          {isVideoShare && (
            <button
              type="button"
              disabled={preparingVideo}
              onClick={handleLinkFallbackShare}
              className="w-full h-9 rounded-xl bg-[#18181F] border border-[#2C2C38] hover:border-[#EC4899]/50 text-xs font-medium text-[#C2C2CE] hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Copy or share link instead</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
