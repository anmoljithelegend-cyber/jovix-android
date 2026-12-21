import React, { useEffect, useState } from 'react';
import { X, Send, Loader2, MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { timeAgo, formatError } from '../lib/helpers';
import type { CommentItem, Profile } from '../types/database';
import { Avatar, MentionText } from './JovixPrimitives';

interface CommentsSheetProps {
  target: {
    kind: 'post' | 'reel' | 'story';
    id: string;
    ownerId: string;
  };
  currentUserId: string;
  currentProfile: Profile | null;
  onClose: () => void;
  onCommentAdded: () => void;
  onMentionClick: (username: string) => void;
}

export function CommentsSheet({
  target,
  currentUserId,
  currentProfile,
  onClose,
  onCommentAdded,
  onMentionClick,
}: CommentsSheetProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const column = target.kind === 'post' ? 'post_id' : target.kind === 'reel' ? 'reel_id' : 'story_id';

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const { data, error: fetchErr } = await supabase
          .from('comments')
          .select('*')
          .eq(column, target.id)
          .order('created_at', { ascending: true });
        if (fetchErr) throw fetchErr;
        const rows = (data || []) as CommentItem[];
        const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
        const profileMap = new Map<string, Profile>();
        if (userIds.length > 0) {
          const { data: profs } = await supabase.from('profiles').select('*').in('id', userIds);
          for (const p of (profs || []) as Profile[]) {
            profileMap.set(p.id, p);
          }
        }
        if (!active) return;
        setComments(rows.map((r) => ({ ...r, profile: profileMap.get(r.user_id) })));
      } catch (err) {
        if (active) setError(formatError(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [column, target.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        user_id: currentUserId,
        post_id: target.kind === 'post' ? target.id : null,
        reel_id: target.kind === 'reel' ? target.id : null,
        story_id: target.kind === 'story' ? target.id : null,
        content,
      };
      const { data, error: insErr } = await supabase
        .from('comments')
        .insert(payload)
        .select('*')
        .single();
      if (insErr) throw insErr;

      if (target.ownerId !== currentUserId) {
        await supabase.from('notifications').insert({
          user_id: target.ownerId,
          actor_id: currentUserId,
          type: 'comment',
          post_id: target.kind === 'post' ? target.id : null,
          reel_id: target.kind === 'reel' ? target.id : null,
          is_read: false,
        });
      }

      setComments((prev) => [
        ...prev,
        { ...(data as CommentItem), profile: currentProfile || undefined },
      ]);
      setDraft('');
      onCommentAdded();
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-end lg:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#0F0F13] border border-[#24242E] rounded-t-3xl lg:rounded-2xl flex flex-col max-h-[82vh] animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#343442] mx-auto mt-3 lg:hidden" />
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#24242E]">
          <h3 className="text-sm font-semibold text-[#F5F5F7]">Comments</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#9494A3] hover:text-[#F5F5F7] hover:bg-[#18181F] transition-colors cursor-pointer"
            aria-label="Close comments"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 min-h-[220px]">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-5 h-5 animate-spin text-[#9494A3]" />
            </div>
          ) : error ? (
            <p className="text-xs text-rose-400 text-center py-6">{error}</p>
          ) : comments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <MessageCircle className="w-8 h-8 text-[#4F4F60] mb-2" />
              <p className="text-sm font-medium text-[#F5F5F7]">No comments yet</p>
              <p className="text-xs text-[#9494A3] mt-1">Be the first to start the conversation.</p>
            </div>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (c.profile?.username) {
                      onClose();
                      onMentionClick(c.profile.username);
                    }
                  }}
                  className="cursor-pointer shrink-0"
                >
                  <Avatar
                    src={c.profile?.avatar_url}
                    username={c.profile?.username || 'user'}
                    size={34}
                  />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="text-sm leading-relaxed text-[#F5F5F7] break-words">
                    <button
                      type="button"
                      onClick={() => {
                        if (c.profile?.username) {
                          onClose();
                          onMentionClick(c.profile.username);
                        }
                      }}
                      className="font-semibold mr-2 hover:text-[#EC4899] transition-colors cursor-pointer"
                    >
                      {c.profile?.username || 'user'}
                    </button>
                    <MentionText
                      text={c.content}
                      onMentionClick={(u) => {
                        onClose();
                        onMentionClick(u);
                      }}
                    />
                  </div>
                  <p className="text-xs text-[#9494A3] mt-0.5">{timeAgo(c.created_at)}</p>
                </div>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="px-4 py-3 border-t border-[#24242E] flex items-center gap-2.5 pb-safe"
        >
          <Avatar src={currentProfile?.avatar_url} username={currentProfile?.username} size={34} />
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a comment..."
            className="flex-1 h-10 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || submitting}
            className="h-10 w-10 rounded-xl jovix-gradient text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
            aria-label="Send comment"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}
