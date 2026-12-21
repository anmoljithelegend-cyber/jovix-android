import React, { useEffect, useState } from 'react';
import { Bell, Check, X, Loader2, Heart, MessageCircle, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { timeAgo, formatError } from '../lib/helpers';
import type { NotificationRow, Profile } from '../types/database';
import { Avatar, EmptyState } from './JovixPrimitives';

interface NotificationsViewProps {
  currentUserId: string;
  onOpenProfile: (userId: string) => void;
  onUnreadCleared: () => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

export function NotificationsView({
  currentUserId,
  onOpenProfile,
  onUnreadCleared,
  onToast,
}: NotificationsViewProps) {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', currentUserId)
          .order('created_at', { ascending: false })
          .limit(60);
        if (error) throw error;
        const rows = (data || []) as NotificationRow[];
        const actorIds = Array.from(new Set(rows.map((r) => r.actor_id)));
        const profMap = new Map<string, Profile>();
        if (actorIds.length > 0) {
          const { data: profs } = await supabase.from('profiles').select('*').in('id', actorIds);
          for (const p of (profs || []) as Profile[]) {
            profMap.set(p.id, p);
          }
        }
        if (!active) return;
        setItems(rows.map((r) => ({ ...r, actor: profMap.get(r.actor_id) })));

        // Mark unread notifications as read
        if (rows.some((r) => !r.is_read)) {
          await supabase
            .from('notifications')
            .update({ is_read: true })
            .eq('user_id', currentUserId)
            .eq('is_read', false);
          onUnreadCleared();
        }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);

  const handleFollowRequest = async (notif: NotificationRow, accept: boolean) => {
    setBusyId(notif.id);
    try {
      if (accept) {
        const { error } = await supabase
          .from('follows')
          .update({ status: 'accepted' })
          .eq('follower_id', notif.actor_id)
          .eq('following_id', currentUserId);
        if (error) throw error;
        await supabase
          .from('notifications')
          .update({ type: 'follow' })
          .eq('id', notif.id);
        setItems((prev) =>
          prev.map((i) => (i.id === notif.id ? { ...i, type: 'follow' } : i))
        );
        onToast(`Accepted @${notif.actor?.username || 'user'}`);
      } else {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', notif.actor_id)
          .eq('following_id', currentUserId);
        if (error) throw error;
        await supabase.from('notifications').delete().eq('id', notif.id);
        setItems((prev) => prev.filter((i) => i.id !== notif.id));
        onToast('Follow request declined');
      }
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const renderLabel = (n: NotificationRow) => {
    switch (n.type) {
      case 'like':
        return n.reel_id ? 'liked your reel' : 'liked your post';
      case 'comment':
        return n.reel_id ? 'commented on your reel' : 'commented on your post';
      case 'follow_request':
        return 'requested to follow you';
      case 'follow':
      default:
        return 'started following you';
    }
  };

  const renderIcon = (n: NotificationRow) => {
    if (n.type === 'like') return <Heart className="w-3.5 h-3.5 text-[#EC4899] fill-[#EC4899]" />;
    if (n.type === 'comment') return <MessageCircle className="w-3.5 h-3.5 text-[#FF6B2B]" />;
    return <UserPlus className="w-3.5 h-3.5 text-[#8B5CF6]" />;
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 pb-24 lg:pb-12">
      <h1 className="text-xl font-bold text-[#F5F5F7] mb-5">Notifications</h1>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-[#9494A3]" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title="No notifications yet"
          description="Likes, comments, follows, and follow requests from Jovix will appear here."
        />
      ) : (
        <div className="divide-y divide-[#1D1D26] border border-[#1D1D26] rounded-2xl bg-[#0F0F13] overflow-hidden">
          {items.map((n) => (
            <div key={n.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
              <button
                type="button"
                onClick={() => onOpenProfile(n.actor_id)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
              >
                <div className="relative shrink-0">
                  <Avatar src={n.actor?.avatar_url} username={n.actor?.username} size={42} />
                  <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#0F0F13] border border-[#24242E] flex items-center justify-center">
                    {renderIcon(n)}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-[#E4E4EC] leading-snug">
                    <span className="font-semibold text-[#F5F5F7] mr-1">
                      {n.actor?.username || 'Someone'}
                    </span>
                    {renderLabel(n)}
                  </p>
                  <p className="text-xs text-[#6E6E7F] mt-0.5">{timeAgo(n.created_at)}</p>
                </div>
              </button>

              {n.type === 'follow_request' && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === n.id}
                    onClick={() => handleFollowRequest(n, true)}
                    className="h-9 px-3.5 rounded-xl jovix-gradient text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Accept</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === n.id}
                    onClick={() => handleFollowRequest(n, false)}
                    className="h-9 w-9 rounded-xl bg-[#18181F] border border-[#2C2C38] text-[#9494A3] hover:text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
                    aria-label="Decline follow request"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
