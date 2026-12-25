import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  Search,
  PlusSquare,
  Film,
  MessageCircle,
  Heart,
  User,
  Smartphone,
  Loader2,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import {
  supabase,
  ensureOwnProfile,
  blockUserInDb,
  unblockUserInDb,
  deleteOwnPost,
  deleteOwnReel,
  deleteOwnStory,
} from './lib/supabase';
import { formatError, parseSharedVideoMessage } from './lib/helpers';
import {
  playNotificationChime,
  requestNotificationPermissions,
  showSystemNotification,
} from './lib/notifications';
import {
  createCallId,
  ringtonePlayer,
  sendUserCallSignal,
  type ActiveCallSession,
  type CallSignalEvent,
  type CallType,
} from './lib/webrtcCall';
import type {
  AppTab,
  BlockedUserRow,
  FollowRow,
  LikeRow,
  MessageRow,
  NotificationRow,
  Post,
  Profile,
  Reel,
  SavedItemRow,
  Story,
  StoryGroup,
  StoryReshareCard,
} from './types/database';
import {
  Avatar,
  InAppNotificationBanner,
  JovixIconMark,
  JovixWordmark,
  Toast,
  type InAppBannerAlert,
} from './components/JovixPrimitives';
import { AuthView } from './components/AuthView';
import { HomeFeedView } from './components/HomeFeedView';
import { ReelsView } from './components/ReelsView';
import { ExploreView } from './components/ExploreView';
import { CreateStudioView } from './components/CreateStudioView';
import { MessagesAndNotesView } from './components/MessagesAndNotesView';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import { StoryViewer } from './components/StoryViewer';
import { StoryEditorView } from './components/StoryEditorView';
import { CommentsSheet } from './components/CommentsSheet';
import { ShareSheet } from './components/ShareSheet';
import { PostDetailModal } from './components/PostDetailModal';
import { AndroidProjectHub } from './components/AndroidProjectHub';
import { CallOverlay } from './components/CallOverlay';
import { AudioPageModal, type AudioPageTarget } from './components/AudioPageModal';
import type { MusicClipSelection } from './components/MusicClipPicker';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [tab, setTab] = useState<AppTab>('home');
  const [createMode, setCreateMode] = useState<'post' | 'reel' | 'story'>('post');
  const [viewedProfileId, setViewedProfileId] = useState<string | null>(null);
  const [dmPeerId, setDmPeerId] = useState<string | null>(null);
  const [initialReelId, setInitialReelId] = useState<string | null>(null);
  const [showAndroidBeforeAuth, setShowAndroidBeforeAuth] = useState(false);

  // Live Supabase data
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [reels, setReels] = useState<Reel[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [follows, setFollows] = useState<FollowRow[]>([]);
  const [blockedByMeIds, setBlockedByMeIds] = useState<Set<string>>(new Set());
  const [blockedMeIds, setBlockedMeIds] = useState<Set<string>>(new Set());
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [dataLoading, setDataLoading] = useState(false);

  // Modals / overlays
  const [storyViewerGroupIdx, setStoryViewerGroupIdx] = useState<number | null>(null);
  const [customStoryGroups, setCustomStoryGroups] = useState<StoryGroup[] | null>(null);
  const [storyEditorOpen, setStoryEditorOpen] = useState(false);
  const [storyReshareDraft, setStoryReshareDraft] = useState<StoryReshareCard | null>(null);
  const [commentTarget, setCommentTarget] = useState<{
    kind: 'post' | 'reel' | 'story';
    id: string;
    ownerId: string;
  } | null>(null);
  const [shareTarget, setShareTarget] = useState<{
    title: string;
    text: string;
    url?: string;
    reshareItem?: StoryReshareCard | null;
    mediaType?: 'image' | 'video';
  } | null>(null);
  const [detailPost, setDetailPost] = useState<Post | null>(null);
  const [audioPageTarget, setAudioPageTarget] = useState<AudioPageTarget | null>(null);
  const [preloadedMusic, setPreloadedMusic] = useState<MusicClipSelection | null>(null);

  // Real-time Calling & Alert Banner state
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const activeCallRef = useRef<ActiveCallSession | null>(null);
  const [bannerAlert, setBannerAlert] = useState<InAppBannerAlert | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const activeDmPeerIdRef = useRef<string | null>(null);
  const tabRef = useRef<AppTab>('home');
  const profilesRef = useRef<Profile[]>([]);
  const blockedUnionRef = useRef<Set<string>>(new Set());
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const seenMsgIdsRef = useRef<Set<string>>(new Set());

  // Toast
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const showBanner = useCallback((alert: InAppBannerAlert) => {
    setBannerAlert(alert);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBannerAlert(null), 4600);
  }, []);

  const handleActivePeerChange = useCallback((peerId: string | null) => {
    activeDmPeerIdRef.current = peerId;
  }, []);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    tabRef.current = tab;
  }, [tab]);

  useEffect(() => {
    profilesRef.current = profiles;
  }, [profiles]);

  // Auth lifecycle
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
      if (nextSession) setShowAndroidBeforeAuth(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  const currentUserId = session?.user?.id || null;

  const currentProfile = useMemo(
    () => profiles.find((p) => p.id === currentUserId) || null,
    [profiles, currentUserId]
  );

  const followsMap = useMemo(() => {
    const map = new Map<string, FollowRow['status']>();
    if (!currentUserId) return map;
    for (const f of follows) {
      if (f.follower_id === currentUserId) {
        map.set(f.following_id, f.status);
      }
    }
    return map;
  }, [follows, currentUserId]);

  const hiddenUserIds = useMemo(() => {
    const combined = new Set<string>(blockedByMeIds);
    blockedMeIds.forEach((id) => combined.add(id));
    return combined;
  }, [blockedByMeIds, blockedMeIds]);

  useEffect(() => {
    blockedUnionRef.current = hiddenUserIds;
  }, [hiddenUserIds]);

  const storyGroups: StoryGroup[] = useMemo(() => {
    const byUser = new Map<string, Story[]>();
    for (const s of stories) {
      const list = byUser.get(s.user_id) || [];
      list.push(s);
      byUser.set(s.user_id, list);
    }
    const groups: StoryGroup[] = [];
    for (const [uid, list] of byUser.entries()) {
      const prof = profiles.find((p) => p.id === uid);
      if (prof) groups.push({ profile: prof, stories: list });
    }
    // Put current user's stories first if present
    groups.sort((a, b) => {
      if (a.profile.id === currentUserId) return -1;
      if (b.profile.id === currentUserId) return 1;
      return 0;
    });
    return groups;
  }, [stories, profiles, currentUserId]);

  const fetchAllData = useCallback(async () => {
    if (!currentUserId) return;
    setDataLoading(true);
    try {
      const nowIso = new Date().toISOString();
      if (session?.user) {
        try {
          await ensureOwnProfile(session.user);
        } catch {
          // Continue loading feed; ProfileView will retry if needed
        }
      }
      const [
        profsRes,
        postsRes,
        reelsRes,
        storiesRes,
        likesRes,
        commentsRes,
        savedRes,
        followsRes,
        notifCountRes,
        msgCountRes,
      ] = await Promise.all([
        supabase.from('profiles').select('*'),
        supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(60),
        supabase.from('reels').select('*').order('created_at', { ascending: false }).limit(40),
        supabase
          .from('stories')
          .select('*')
          .gt('expires_at', nowIso)
          .order('created_at', { ascending: true }),
        supabase.from('likes').select('*'),
        supabase.from('comments').select('id, post_id, reel_id, story_id'),
        supabase.from('saved_items').select('*').eq('user_id', currentUserId),
        supabase.from('follows').select('*'),
        supabase
          .from('notifications')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', currentUserId)
          .eq('is_read', false),
        supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .eq('receiver_id', currentUserId)
          .eq('is_read', false),
      ]);

      // Fetch creators who have added the current user to their close_friends list
      // and bidirectional blocked_users rows
      const [cfViewerRes, blockedRes] = await Promise.all([
        supabase
          .from('close_friends')
          .select('user_id')
          .eq('friend_id', currentUserId),
        supabase
          .from('blocked_users')
          .select('blocker_id, blocked_id')
          .or(`blocker_id.eq.${currentUserId},blocked_id.eq.${currentUserId}`),
      ]);
      const allowedCloseFriendOwners = new Set<string>(
        cfViewerRes.error
          ? []
          : ((cfViewerRes.data || []) as { user_id: string }[]).map((r) => r.user_id)
      );

      const byMe = new Set<string>();
      const againstMe = new Set<string>();
      if (!blockedRes.error && blockedRes.data) {
        for (const row of blockedRes.data as BlockedUserRow[]) {
          if (row.blocker_id === currentUserId) byMe.add(row.blocked_id);
          if (row.blocked_id === currentUserId) againstMe.add(row.blocker_id);
        }
      }
      const blockedUnion = new Set<string>([...byMe, ...againstMe]);

      const profList = (profsRes.data || []) as Profile[];
      const profMap = new Map(profList.map((p) => [p.id, p]));

      const allLikes = (likesRes.data || []) as LikeRow[];
      const allComments = (commentsRes.data || []) as {
        id: string;
        post_id: string | null;
        reel_id: string | null;
        story_id: string | null;
      }[];
      const savedRows = (savedRes.data || []) as SavedItemRow[];
      const savedPostIds = new Set(savedRows.map((s) => s.post_id).filter(Boolean));
      const savedReelIds = new Set(savedRows.map((s) => s.reel_id).filter(Boolean));

      const hydratedPosts: Post[] = ((postsRes.data || []) as Post[])
        .filter((p) => !blockedUnion.has(p.user_id))
        .map((p) => {
          const postLikes = allLikes.filter((l) => l.post_id === p.id);
          return {
            ...p,
            profile: profMap.get(p.user_id),
            likes_count: postLikes.length,
            comments_count: allComments.filter((c) => c.post_id === p.id).length,
            is_liked: postLikes.some((l) => l.user_id === currentUserId),
            is_saved: savedPostIds.has(p.id),
          };
        });

      const hydratedReels: Reel[] = ((reelsRes.data || []) as Reel[])
        .filter((r) => !blockedUnion.has(r.user_id))
        .map((r) => {
          const reelLikes = allLikes.filter((l) => l.reel_id === r.id);
          return {
            ...r,
            profile: profMap.get(r.user_id),
            likes_count: reelLikes.length,
            comments_count: allComments.filter((c) => c.reel_id === r.id).length,
            is_liked: reelLikes.some((l) => l.user_id === currentUserId),
            is_saved: savedReelIds.has(r.id),
          };
        });

      const hydratedStories: Story[] = ((storiesRes.data || []) as Story[])
        .filter(
          (s) =>
            !blockedUnion.has(s.user_id) &&
            (s.audience !== 'close_friends' ||
              s.user_id === currentUserId ||
              allowedCloseFriendOwners.has(s.user_id))
        )
        .map((s) => {
          const sLikes = allLikes.filter((l) => l.story_id === s.id);
          return {
            ...s,
            profile: profMap.get(s.user_id),
            likes_count: sLikes.length,
            comments_count: allComments.filter((c) => c.story_id === s.id).length,
            is_liked: sLikes.some((l) => l.user_id === currentUserId),
          };
        });

      setProfiles(profList);
      setPosts(hydratedPosts);
      setReels(hydratedReels);
      setStories(hydratedStories);
      setFollows((followsRes.data || []) as FollowRow[]);
      setBlockedByMeIds(byMe);
      setBlockedMeIds(againstMe);
      setUnreadNotifications(notifCountRes.count || 0);
      setUnreadMessages(msgCountRes.count || 0);
    } catch (err) {
      showToast(formatError(err), 'error');
    } finally {
      setDataLoading(false);
    }
  }, [currentUserId, session?.user, showToast]);

  // Automatically request notification permission on app launch
  useEffect(() => {
    requestNotificationPermissions(false).catch(() => {});
  }, []);

  // Re-check / prompt notification permission right after login & subscribe to real-time alerts + incoming calls
  useEffect(() => {
    if (!currentUserId) return;
    requestNotificationPermissions(false).catch(() => {});
    fetchAllData();

    const resolveProfile = async (uid: string): Promise<Profile | undefined> => {
      const local = profilesRef.current.find((p) => p.id === uid);
      if (local) return local;
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', uid)
        .maybeSingle();
      return (data as Profile) || undefined;
    };

    const notifChannel = supabase
      .channel(`notif-${currentUserId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${currentUserId}` },
        async (payload) => {
          const row = payload.new as NotificationRow;
          if (!row?.id || seenNotifIdsRef.current.has(row.id)) return;
          seenNotifIdsRef.current.add(row.id);
          if (blockedUnionRef.current.has(row.actor_id)) return;

          setUnreadNotifications((c) => c + 1);
          const actor = await resolveProfile(row.actor_id);
          const actorName = actor?.username || 'Someone';
          const actionText =
            row.type === 'like'
              ? row.reel_id
                ? 'liked your reel'
                : 'liked your post'
              : row.type === 'comment'
              ? row.reel_id
                ? 'commented on your reel'
                : 'commented on your post'
              : row.type === 'follow_request'
              ? 'requested to follow you'
              : 'started following you';

          playNotificationChime();
          showBanner({
            id: row.id,
            title: `@${actorName}`,
            body: actionText,
            avatarUrl: actor?.avatar_url,
            username: actorName,
            onClick: () => setTab('notifications'),
          });
          showSystemNotification({
            title: 'Jovix',
            body: `${actorName} ${actionText}`,
            tag: `notif-${row.id}`,
            data: { type: row.type, actorId: row.actor_id },
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${currentUserId}` },
        async (payload) => {
          const msg = payload.new as MessageRow;
          if (!msg?.id || seenMsgIdsRef.current.has(msg.id)) return;
          seenMsgIdsRef.current.add(msg.id);
          if (blockedUnionRef.current.has(msg.sender_id)) return;

          const viewingSender =
            tabRef.current === 'messages' && activeDmPeerIdRef.current === msg.sender_id;
          if (!viewingSender) {
            setUnreadMessages((c) => c + 1);
          }

          const sender = await resolveProfile(msg.sender_id);
          const senderName = sender?.username || 'New message';
          const parsedVideo = parseSharedVideoMessage(msg.content || '');
          const preview = parsedVideo
            ? parsedVideo.isReel
              ? 'Sent you a reel'
              : 'Sent you a video'
            : (msg.content || 'Sent you a message').slice(0, 120);

          if (!viewingSender) {
            playNotificationChime();
            showBanner({
              id: msg.id,
              title: sender?.full_name || `@${senderName}`,
              body: preview,
              avatarUrl: sender?.avatar_url,
              username: senderName,
              onClick: () => {
                setDmPeerId(msg.sender_id);
                setTab('messages');
              },
            });
          }
          if (!viewingSender || (typeof document !== 'undefined' && document.hidden)) {
            showSystemNotification({
              title: sender?.full_name || `@${senderName}`,
              body: preview,
              tag: `dm-${msg.id}`,
              data: { type: 'message', senderId: msg.sender_id },
            });
          }
        }
      )
      .subscribe();

    // Global incoming Audio/Video call listener so calls arrive anywhere in the app
    const callChannel = supabase
      .channel(`calls:${currentUserId}`, {
        config: { broadcast: { self: false, ack: false } },
      })
      .on('broadcast', { event: 'call-signal' }, ({ payload }) => {
        if (!payload) return;
        const signal = payload as CallSignalEvent;
        if (signal.fromUserId === currentUserId) return;

        if (signal.type === 'invite') {
          if (blockedUnionRef.current.has(signal.fromUserId)) {
            sendUserCallSignal(signal.fromUserId, {
              type: 'reject',
              callId: signal.callId,
              fromUserId: currentUserId,
              reason: 'blocked',
            }).catch(() => {});
            return;
          }
          if (activeCallRef.current && activeCallRef.current.callId !== signal.callId) {
            sendUserCallSignal(signal.fromUserId, {
              type: 'reject',
              callId: signal.callId,
              fromUserId: currentUserId,
              reason: 'busy',
            }).catch(() => {});
            return;
          }
          const caller = signal.fromProfile;
          setActiveCall({
            callId: signal.callId,
            peer: caller,
            callType: signal.callType,
            direction: 'incoming',
            phase: 'incoming',
          });
          showSystemNotification({
            title: `Incoming ${signal.callType === 'video' ? 'video' : 'audio'} call`,
            body: `${caller.full_name || caller.username} is calling you on Jovix`,
            tag: `call-${signal.callId}`,
            data: { type: 'call', callId: signal.callId, callerId: caller.id },
          });
          return;
        }

        if (signal.type === 'cancel') {
          if (activeCallRef.current?.callId === signal.callId) {
            ringtonePlayer.stop();
            setActiveCall(null);
            showToast('Missed call');
          }
          return;
        }

        if (signal.type === 'reject') {
          if (activeCallRef.current?.callId === signal.callId) {
            ringtonePlayer.stop();
            setActiveCall(null);
            showToast(signal.reason === 'busy' ? 'User is on another call' : 'Call declined');
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(notifChannel);
      supabase.removeChannel(callChannel);
    };
  }, [currentUserId, fetchAllData, showBanner, showToast]);

  const handleStartCall = useCallback(
    (peer: Profile, callType: CallType) => {
      if (!currentUserId || peer.id === currentUserId) return;
      if (activeCallRef.current) {
        showToast('You are already on a call', 'info');
        return;
      }
      if (blockedUnionRef.current.has(peer.id)) {
        showToast('You cannot call a blocked account', 'error');
        return;
      }
      setActiveCall({
        callId: createCallId(currentUserId, peer.id),
        peer,
        callType,
        direction: 'outgoing',
        phase: 'outgoing',
      });
    },
    [currentUserId, showToast]
  );

  const openProfile = async (usernameOrId: string, byUsername = false) => {
    if (!usernameOrId) return;
    if (!byUsername) {
      setViewedProfileId(usernameOrId);
      setTab('profile');
      return;
    }
    const clean = usernameOrId.replace(/^@/, '').toLowerCase();
    const localMatch = profiles.find((p) => p.username.toLowerCase() === clean);
    if (localMatch) {
      setViewedProfileId(localMatch.id);
      setTab('profile');
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select('id')
      .ilike('username', clean)
      .maybeSingle();
    if (data?.id) {
      setViewedProfileId(data.id);
      setTab('profile');
    } else {
      showToast(`Profile @${clean} not found`, 'error');
    }
  };

  const handleToggleFollow = async (targetUserId: string, targetIsPrivate: boolean) => {
    if (!currentUserId || targetUserId === currentUserId) return;
    const existing = followsMap.get(targetUserId);
    try {
      if (existing) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', currentUserId)
          .eq('following_id', targetUserId);
        if (error) throw error;
        setFollows((prev) =>
          prev.filter((f) => !(f.follower_id === currentUserId && f.following_id === targetUserId))
        );
        showToast(existing === 'pending' ? 'Request canceled' : 'Unfollowed');
      } else {
        const status: FollowRow['status'] = targetIsPrivate ? 'pending' : 'accepted';
        const { error } = await supabase.from('follows').insert({
          follower_id: currentUserId,
          following_id: targetUserId,
          status,
        });
        if (error) throw error;
        await supabase.from('notifications').insert({
          user_id: targetUserId,
          actor_id: currentUserId,
          type: targetIsPrivate ? 'follow_request' : 'follow',
          is_read: false,
        });
        setFollows((prev) => [
          ...prev,
          {
            follower_id: currentUserId,
            following_id: targetUserId,
            status,
            created_at: new Date().toISOString(),
          },
        ]);
        showToast(targetIsPrivate ? 'Follow request sent' : 'Following');
      }
    } catch (err) {
      showToast(formatError(err), 'error');
    }
  };

  const handleBlockUser = async (targetUserId: string) => {
    if (!currentUserId || !targetUserId || targetUserId === currentUserId) return;
    try {
      await blockUserInDb(currentUserId, targetUserId);
      setBlockedByMeIds((prev) => new Set(prev).add(targetUserId));
      setFollows((prev) =>
        prev.filter(
          (f) =>
            !(
              (f.follower_id === currentUserId && f.following_id === targetUserId) ||
              (f.follower_id === targetUserId && f.following_id === currentUserId)
            )
        )
      );
      setPosts((prev) => prev.filter((p) => p.user_id !== targetUserId));
      setReels((prev) => prev.filter((r) => r.user_id !== targetUserId));
      setStories((prev) => prev.filter((s) => s.user_id !== targetUserId));
      const target = profiles.find((p) => p.id === targetUserId);
      showToast(target ? `Blocked @${target.username}` : 'Account blocked');
    } catch (err) {
      showToast(formatError(err), 'error');
    }
  };

  const handleUnblockUser = async (targetUserId: string) => {
    if (!currentUserId || !targetUserId) return;
    try {
      await unblockUserInDb(currentUserId, targetUserId);
      setBlockedByMeIds((prev) => {
        const next = new Set(prev);
        next.delete(targetUserId);
        return next;
      });
      const target = profiles.find((p) => p.id === targetUserId);
      showToast(target ? `Unblocked @${target.username}` : 'Account unblocked');
      fetchAllData();
    } catch (err) {
      showToast(formatError(err), 'error');
    }
  };

  const handleDeletePost = async (post: Post) => {
    if (!currentUserId || post.user_id !== currentUserId) return;
    try {
      await deleteOwnPost(post.id, currentUserId, post.media_url);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      if (detailPost?.id === post.id) setDetailPost(null);
      showToast('Post deleted');
    } catch (err) {
      showToast(formatError(err), 'error');
    }
  };

  const handleDeleteReel = async (reel: Reel) => {
    if (!currentUserId || reel.user_id !== currentUserId) return;
    try {
      await deleteOwnReel(reel.id, currentUserId, reel.video_url);
      setReels((prev) => prev.filter((r) => r.id !== reel.id));
      showToast('Reel deleted');
    } catch (err) {
      showToast(formatError(err), 'error');
    }
  };

  const handleDeleteStory = async (story: Story, isReshare: boolean) => {
    if (!currentUserId || story.user_id !== currentUserId) return;
    try {
      await deleteOwnStory(story.id, currentUserId, story.media_url, isReshare);
      setStories((prev) => prev.filter((s) => s.id !== story.id));
      showToast('Story deleted');
    } catch (err) {
      showToast(formatError(err), 'error');
    }
  };

  const handleOpenPostById = async (postId: string) => {
    const existing = posts.find((p) => p.id === postId);
    if (existing) {
      setDetailPost(existing);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('id', postId)
        .maybeSingle();
      if (error || !data) {
        showToast('Post is no longer available', 'error');
        return;
      }
      const p = data as Post;
      const prof = profiles.find((pr) => pr.id === p.user_id);
      setDetailPost({ ...p, profile: prof });
    } catch {
      showToast('Post is no longer available', 'error');
    }
  };

  const handleSignOut = async () => {
    ringtonePlayer.stop();
    setActiveCall(null);
    await supabase.auth.signOut();
    setPosts([]);
    setReels([]);
    setStories([]);
    setFollows([]);
    setBlockedByMeIds(new Set());
    setBlockedMeIds(new Set());
    setProfiles([]);
    setViewedProfileId(null);
    setTab('home');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#050507] flex flex-col items-center justify-center gap-4">
        <JovixIconMark size={64} />
        <Loader2 className="w-5 h-5 animate-spin text-[#EC4899]" />
      </div>
    );
  }

  if (!session || !currentUserId) {
    if (showAndroidBeforeAuth) {
      return (
        <>
          <AndroidProjectHub
            onBack={() => setShowAndroidBeforeAuth(false)}
            onToast={showToast}
          />
          <Toast message={toast?.message || null} tone={toast?.tone} />
        </>
      );
    }
    return (
      <>
        <AuthView onOpenAndroidHub={() => setShowAndroidBeforeAuth(true)} />
        <Toast message={toast?.message || null} tone={toast?.tone} />
      </>
    );
  }

  if (tab === 'android') {
    return (
      <>
        <AndroidProjectHub onBack={() => setTab('home')} onToast={showToast} />
        <Toast message={toast?.message || null} tone={toast?.tone} />
      </>
    );
  }

  const navItems: {
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Search },
    { id: 'reels', label: 'Reels', icon: Film },
    { id: 'messages', label: 'Messages', icon: MessageCircle, badge: unreadMessages },
    { id: 'notifications', label: 'Notifications', icon: Heart, badge: unreadNotifications },
    { id: 'create', label: 'Create', icon: PlusSquare },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const isReels = tab === 'reels';
  const isStoryViewerOpen =
    storyViewerGroupIdx !== null && (customStoryGroups || storyGroups).length > 0;

  return (
    <div className="h-[100dvh] max-h-[100dvh] overflow-hidden bg-[#050507] text-[#F5F5F7] flex flex-col lg:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-[236px] border-r border-[#1D1D26] bg-[#050507] flex-col px-3 py-6 z-40">
        <button
          type="button"
          onClick={() => setTab('home')}
          className="flex items-center gap-2.5 px-3 mb-8 cursor-pointer text-left"
        >
          <JovixIconMark size={34} />
          <JovixWordmark size="md" />
        </button>

        <nav className="flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.id === tab && (item.id !== 'profile' || !viewedProfileId || viewedProfileId === currentUserId);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'profile') setViewedProfileId(currentUserId);
                  setTab(item.id);
                }}
                className={`w-full h-11 px-3 rounded-xl flex items-center justify-between text-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#14141D] text-white font-semibold'
                    : 'text-[#A5A5B4] hover:bg-[#101017] hover:text-white font-medium'
                }`}
              >
                <span className="flex items-center gap-3.5">
                  <Icon className={`w-5 h-5 ${active ? 'text-[#EC4899]' : ''}`} />
                  <span>{item.label}</span>
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full jovix-gradient text-[11px] font-bold text-white flex items-center justify-center tabular-nums">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[#1D1D26] space-y-2">
          <button
            type="button"
            onClick={() => setTab('android')}
            className="w-full h-10 px-3 rounded-xl bg-[#12121A] border border-[#24242E] hover:border-[#EC4899]/50 flex items-center gap-2.5 text-xs font-semibold text-[#E4E4EC] cursor-pointer transition-colors"
          >
            <Smartphone className="w-4 h-4 text-[#EC4899]" />
            <span>Android Project</span>
          </button>

          {currentProfile && (
            <button
              type="button"
              onClick={() => {
                setViewedProfileId(currentUserId);
                setTab('profile');
              }}
              className="w-full px-3 py-2 rounded-xl hover:bg-[#12121A] flex items-center gap-2.5 text-left cursor-pointer"
            >
              <Avatar src={currentProfile.avatar_url} username={currentProfile.username} size={30} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F5F5F7] truncate">
                  {currentProfile.username}
                </p>
                {currentProfile.full_name && (
                  <p className="text-[11px] text-[#6E6E7F] truncate">{currentProfile.full_name}</p>
                )}
              </div>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        className={`flex-1 min-h-0 lg:ml-[236px] w-full relative ${
          isReels || tab === 'messages'
            ? 'flex flex-col overflow-hidden'
            : 'overflow-y-auto overflow-x-hidden'
        }`}
      >
        {/* Mobile Top App Bar (52px compact) — hidden on Reels & Profile which render their own headers */}
        {!isReels && tab !== 'profile' && (
          <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 bg-[#050507]/90 backdrop-blur-md border-b border-[#1D1D26] flex items-center justify-between pt-safe">
            <button
              type="button"
              onClick={() => setTab('home')}
              className="flex items-center gap-2 cursor-pointer"
            >
              <JovixIconMark size={28} />
              <JovixWordmark size="sm" />
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab('android')}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#C2C2CE] hover:text-white cursor-pointer"
                aria-label="Android project source"
              >
                <Smartphone className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setTab('notifications')}
                className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#F5F5F7] cursor-pointer"
                aria-label="Notifications"
              >
                <Heart className={`w-5 h-5 ${tab === 'notifications' ? 'text-[#EC4899] fill-[#EC4899]' : ''}`} />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full jovix-gradient text-[9px] font-bold text-white flex items-center justify-center tabular-nums">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setTab('messages')}
                className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#F5F5F7] cursor-pointer"
                aria-label="Direct messages"
              >
                <MessageCircle className={`w-5 h-5 ${tab === 'messages' ? 'text-[#EC4899]' : ''}`} />
                {unreadMessages > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full jovix-gradient text-[9px] font-bold text-white flex items-center justify-center tabular-nums">
                    {unreadMessages > 9 ? '9+' : unreadMessages}
                  </span>
                )}
              </button>
            </div>
          </header>
        )}

        {/* Active Screen */}
        {tab === 'home' && (
          <HomeFeedView
            currentUserId={currentUserId}
            currentProfile={currentProfile}
            storyGroups={storyGroups}
            posts={posts}
            reels={reels}
            loading={dataLoading}
            onRefresh={fetchAllData}
            onOpenStoryGroup={(idx) => setStoryViewerGroupIdx(idx)}
            onOpenCreate={(mode) => {
              if (mode === 'story') {
                setStoryEditorOpen(true);
              } else {
                setCreateMode(mode);
                setTab('create');
              }
            }}
            onOpenComments={(targetId, ownerId, kind = 'post') =>
              setCommentTarget({ kind, id: targetId, ownerId })
            }
            onOpenShare={(title, text, url, reshareItem, mediaType) =>
              setShareTarget({ title, text, url, reshareItem, mediaType })
            }
            onOpenProfile={openProfile}
            onOpenReel={(reelId) => {
              setInitialReelId(reelId);
              setTab('reels');
            }}
            onOpenAudio={(audioName, audioUrl, meta) =>
              setAudioPageTarget({
                audioName,
                audioUrl,
                sourceReelId: meta?.sourceReelId,
                musicId: meta?.musicId,
              })
            }
            isStoryViewerOpen={isStoryViewerOpen}
            onPostMutated={(postId, patch) =>
              setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, ...patch } : p)))
            }
            onReelMutated={(reelId, patch) =>
              setReels((prev) => prev.map((r) => (r.id === reelId ? { ...r, ...patch } : r)))
            }
            onDeletePost={handleDeletePost}
            onDeleteReel={handleDeleteReel}
            onToast={showToast}
          />
        )}

        {tab === 'explore' && (
          <ExploreView
            posts={posts}
            reels={reels}
            loading={dataLoading}
            blockedUserIds={hiddenUserIds}
            onOpenProfile={openProfile}
            onOpenReels={() => setTab('reels')}
            onOpenPostModal={(p) => setDetailPost(p)}
            onOpenCreate={(mode) => {
              setCreateMode(mode);
              setTab('create');
            }}
          />
        )}

        {tab === 'create' && (
          <CreateStudioView
            currentUserId={currentUserId}
            initialMode={createMode}
            initialMusic={preloadedMusic}
            onClearInitialMusic={() => setPreloadedMusic(null)}
            onOpenStoryEditor={() => setStoryEditorOpen(true)}
            onPublished={async (mode) => {
              await fetchAllData();
              setTab(mode === 'reel' ? 'reels' : 'home');
            }}
            onToast={showToast}
          />
        )}

        {tab === 'reels' && (
          <ReelsView
            currentUserId={currentUserId}
            reels={reels}
            initialReelId={initialReelId}
            onClearInitialReel={() => setInitialReelId(null)}
            followsMap={followsMap}
            loading={dataLoading}
            onOpenCreate={(mode) => {
              setCreateMode(mode);
              setTab('create');
            }}
            onOpenComments={(reelId, ownerId) =>
              setCommentTarget({ kind: 'reel', id: reelId, ownerId })
            }
            onOpenShare={(title, text, url, reshareItem, mediaType) =>
              setShareTarget({ title, text, url, reshareItem, mediaType })
            }
            onOpenProfile={openProfile}
            onOpenAudio={(audioName, audioUrl, meta) =>
              setAudioPageTarget({
                audioName,
                audioUrl,
                sourceReelId: meta?.sourceReelId,
                musicId: meta?.musicId,
              })
            }
            onReelMutated={(reelId, patch) =>
              setReels((prev) => prev.map((r) => (r.id === reelId ? { ...r, ...patch } : r)))
            }
            onDeleteReel={handleDeleteReel}
            onToggleFollow={handleToggleFollow}
            onToast={showToast}
          />
        )}

        {tab === 'messages' && (
          <MessagesAndNotesView
            currentUserId={currentUserId}
            currentProfile={currentProfile}
            initialPeerId={dmPeerId}
            onClearInitialPeer={() => setDmPeerId(null)}
            blockedByMeIds={blockedByMeIds}
            blockedMeIds={blockedMeIds}
            onBlockUser={handleBlockUser}
            onUnblockUser={handleUnblockUser}
            onStartCall={handleStartCall}
            onActivePeerChange={handleActivePeerChange}
            onUnreadCountChange={setUnreadMessages}
            reels={reels}
            posts={posts}
            onOpenReel={(reelId) => {
              setInitialReelId(reelId);
              setTab('reels');
            }}
            onOpenPost={handleOpenPostById}
            onOpenProfile={(uid) => openProfile(uid, false)}
            onToast={showToast}
          />
        )}

        {tab === 'notifications' && (
          <NotificationsView
            currentUserId={currentUserId}
            onOpenProfile={(uid) => openProfile(uid, false)}
            onUnreadCleared={() => setUnreadNotifications(0)}
            onToast={showToast}
          />
        )}

        {tab === 'profile' && (
          <ProfileView
            profileId={viewedProfileId || currentUserId}
            currentUserId={currentUserId}
            sessionUser={session.user}
            followsMap={followsMap}
            blockedByMeIds={blockedByMeIds}
            blockedMeIds={blockedMeIds}
            onBlockUser={handleBlockUser}
            onUnblockUser={handleUnblockUser}
            onToggleFollow={handleToggleFollow}
            onOpenMessage={(peerId) => {
              setDmPeerId(peerId);
              setTab('messages');
            }}
            onOpenCreate={(mode) => {
              if (mode === 'story') {
                setStoryEditorOpen(true);
              } else {
                setCreateMode(mode);
                setTab('create');
              }
            }}
            onOpenPostModal={(p) => setDetailPost(p)}
            onOpenReels={() => setTab('reels')}
            onOpenNotifications={() => setTab('notifications')}
            onOpenHighlight={(hlProfile, hlStories) => {
              setCustomStoryGroups([{ profile: hlProfile, stories: hlStories }]);
              setStoryViewerGroupIdx(0);
            }}
            activeStories={
              storyGroups.find((g) => g.profile.id === (viewedProfileId || currentUserId))?.stories || []
            }
            onOpenProfile={(uid) => openProfile(uid, false)}
            onProfileUpdated={(updated) => {
              setProfiles((prev) => {
                const exists = prev.some((p) => p.id === updated.id);
                return exists
                  ? prev.map((p) => (p.id === updated.id ? updated : p))
                  : [...prev, updated];
              });
            }}
            onSignOut={handleSignOut}
            onOpenAndroidHub={() => setTab('android')}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar — positioned inside 100dvh flex shell so content never extends under Android system nav bar */}
      <nav className="lg:hidden shrink-0 z-40 min-h-[60px] bg-[#050507]/95 backdrop-blur-md border-t border-[#1D1D26] grid grid-cols-5 items-center pt-1.5 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => setTab('home')}
          className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            tab === 'home' ? 'text-white' : 'text-[#9494A3]'
          }`}
          aria-label="Home"
        >
          <Home className={`w-[22px] h-[22px] ${tab === 'home' ? 'stroke-[2.5]' : ''}`} />
          <span className="text-[10px] font-medium leading-none">Home</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('reels')}
          className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            tab === 'reels' ? 'text-white' : 'text-[#9494A3]'
          }`}
          aria-label="Reels"
        >
          <Film className={`w-[22px] h-[22px] ${tab === 'reels' ? 'stroke-[2.5]' : ''}`} />
          <span className="text-[10px] font-medium leading-none">Reels</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCreateMode('post');
            setTab('create');
          }}
          className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            tab === 'create' ? 'text-white' : 'text-[#9494A3]'
          }`}
          aria-label="Create post, reel, or story"
        >
          <PlusSquare
            className={`w-[23px] h-[23px] ${
              tab === 'create' ? 'stroke-[2.5] text-[#EC4899]' : ''
            }`}
          />
          <span className="text-[10px] font-medium leading-none">Create</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('explore')}
          className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            tab === 'explore' ? 'text-white' : 'text-[#9494A3]'
          }`}
          aria-label="Search"
        >
          <Search className={`w-[22px] h-[22px] ${tab === 'explore' ? 'stroke-[2.5]' : ''}`} />
          <span className="text-[10px] font-medium leading-none">Search</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewedProfileId(currentUserId);
            setTab('profile');
          }}
          className="h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
          aria-label="Profile"
        >
          <span
            className={`rounded-full p-[1.5px] ${
              tab === 'profile' ? 'jovix-gradient' : 'border border-transparent'
            }`}
          >
            <Avatar
              src={currentProfile?.avatar_url}
              username={currentProfile?.username || 'You'}
              size={24}
            />
          </span>
          <span
            className={`text-[10px] font-medium leading-none ${
              tab === 'profile' ? 'text-white' : 'text-[#9494A3]'
            }`}
          >
            Profile
          </span>
        </button>
      </nav>

      {/* Full-Screen Story Editor */}
      {storyEditorOpen && (
        <StoryEditorView
          currentUserId={currentUserId}
          currentProfile={currentProfile}
          initialReshare={storyReshareDraft}
          onClose={() => {
            setStoryEditorOpen(false);
            setStoryReshareDraft(null);
          }}
          onPublished={async () => {
            setStoryEditorOpen(false);
            setStoryReshareDraft(null);
            await fetchAllData();
            setTab('home');
          }}
          onToast={showToast}
        />
      )}

      {/* Overlays & Sheets */}
      {storyViewerGroupIdx !== null && (customStoryGroups || storyGroups).length > 0 && (
        <StoryViewer
          groups={customStoryGroups || storyGroups}
          initialGroupIndex={storyViewerGroupIdx}
          currentUserId={currentUserId}
          onClose={() => {
            setStoryViewerGroupIdx(null);
            setCustomStoryGroups(null);
          }}
          onOpenComments={(storyId, ownerId) =>
            setCommentTarget({ kind: 'story', id: storyId, ownerId })
          }
          onOpenShare={(title, text, url) => setShareTarget({ title, text, url })}
          onMentionClick={(u) => openProfile(u, true)}
          onStoryLikeChange={(storyId, liked, count) =>
            setStories((prev) =>
              prev.map((s) =>
                s.id === storyId ? { ...s, is_liked: liked, likes_count: count } : s
              )
            )
          }
          onOpenReel={(reelId) => {
            setInitialReelId(reelId);
            setTab('reels');
          }}
          onOpenPost={handleOpenPostById}
          onDeleteStory={handleDeleteStory}
          onToast={showToast}
        />
      )}

      {commentTarget && (
        <CommentsSheet
          target={commentTarget}
          currentUserId={currentUserId}
          currentProfile={currentProfile}
          onClose={() => setCommentTarget(null)}
          onCommentAdded={() => {
            if (commentTarget.kind === 'post') {
              setPosts((prev) =>
                prev.map((p) =>
                  p.id === commentTarget.id
                    ? { ...p, comments_count: (p.comments_count || 0) + 1 }
                    : p
                )
              );
            } else if (commentTarget.kind === 'reel') {
              setReels((prev) =>
                prev.map((r) =>
                  r.id === commentTarget.id
                    ? { ...r, comments_count: (r.comments_count || 0) + 1 }
                    : r
                )
              );
            }
          }}
          onMentionClick={(u) => openProfile(u, true)}
        />
      )}

      {shareTarget && (
        <ShareSheet
          title={shareTarget.title}
          shareText={shareTarget.text}
          shareUrl={shareTarget.url}
          mediaType={shareTarget.mediaType}
          currentUserId={currentUserId}
          reshareItem={shareTarget.reshareItem}
          onAddToStory={(item) => {
            setShareTarget(null);
            setStoryReshareDraft(item);
            setStoryEditorOpen(true);
          }}
          onClose={() => setShareTarget(null)}
          onToast={showToast}
        />
      )}

      {detailPost && (
        <PostDetailModal
          post={detailPost}
          onClose={() => setDetailPost(null)}
          onOpenComments={(postId, ownerId) =>
            setCommentTarget({ kind: 'post', id: postId, ownerId })
          }
          onOpenShare={(title, text, url, reshareItem, mediaType) =>
            setShareTarget({ title, text, url, reshareItem, mediaType })
          }
          onOpenProfile={openProfile}
        />
      )}

      {/* Instagram-style Audio / Music Page Modal */}
      {audioPageTarget && (
        <AudioPageModal
          audioName={audioPageTarget.audioName}
          audioUrl={audioPageTarget.audioUrl}
          musicId={audioPageTarget.musicId}
          sourceReelId={audioPageTarget.sourceReelId}
          allReels={reels}
          blockedUserIds={hiddenUserIds}
          onClose={() => setAudioPageTarget(null)}
          onUseAudio={(selection) => {
            setPreloadedMusic(selection);
            setCreateMode('reel');
            setAudioPageTarget(null);
            setTab('create');
          }}
          onOpenReel={(reelId) => {
            setAudioPageTarget(null);
            setInitialReelId(reelId);
            setTab('reels');
          }}
        />
      )}

      {/* Full-Screen Audio & Video Calling UI (WebRTC + Supabase Realtime) */}
      {activeCall && (
        <CallOverlay
          session={activeCall}
          currentUserId={currentUserId}
          currentProfile={currentProfile}
          onAcceptIncoming={() =>
            setActiveCall((prev) => (prev ? { ...prev, phase: 'active' } : null))
          }
          onEnd={(reason) => {
            setActiveCall(null);
            if (reason) showToast(reason);
          }}
          onToast={showToast}
        />
      )}

      {/* Real-Time In-App Notification Banner */}
      <InAppNotificationBanner
        alert={bannerAlert}
        onDismiss={() => setBannerAlert(null)}
      />

      <Toast message={toast?.message || null} tone={toast?.tone} />
    </div>
  );
}
