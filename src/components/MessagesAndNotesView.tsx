import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Plus,
  Music,
  ArrowLeft,
  MessageSquare,
  X,
  Loader2,
  Search,
  MoreVertical,
  Ban,
  Phone,
  Video,
  Film,
  Play,
  Pause,
  Volume2,
  VolumeX,
  ChevronUp,
  ChevronDown,
  Heart,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  timeAgo,
  formatError,
  parseSharedVideoMessage,
  type ParsedSharedVideoMessage,
} from '../lib/helpers';
import {
  getChatKey,
  getThemeById,
  formatThemeSystemMessage,
  parseThemeSystemMessage,
  parseSharedImageUrl,
  loadMutedChatKeys,
  saveMutedChatKeys,
  loadChatThemeCache,
  saveChatThemeCache,
  type ChatThemeId,
} from '../lib/chatThemes';
import { searchItunesSongs, type ItunesTrack } from '../lib/itunesMusic';
import type { CallType } from '../lib/webrtcCall';
import type { MessageRow, NoteRow, Post, Profile, Reel } from '../types/database';
import { Avatar, EmptyState } from './JovixPrimitives';
import { ChatDetailsModal } from './ChatDetailsModal';

interface MessagesAndNotesViewProps {
  currentUserId: string;
  currentProfile: Profile | null;
  initialPeerId?: string | null;
  onClearInitialPeer?: () => void;
  blockedByMeIds: Set<string>;
  blockedMeIds: Set<string>;
  onBlockUser: (targetUserId: string) => Promise<void>;
  onUnblockUser: (targetUserId: string) => Promise<void>;
  onStartCall: (peer: Profile, callType: CallType) => void;
  onActivePeerChange?: (peerId: string | null) => void;
  onUnreadCountChange?: (count: number) => void;
  reels?: Reel[];
  posts?: Post[];
  onOpenReel?: (reelId: string) => void;
  onOpenPost?: (postId: string) => void;
  onOpenProfile?: (userId: string) => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

export function MessagesAndNotesView({
  currentUserId,
  currentProfile,
  initialPeerId,
  onClearInitialPeer,
  blockedByMeIds,
  blockedMeIds,
  onBlockUser,
  onUnblockUser,
  onStartCall,
  onActivePeerChange,
  onUnreadCountChange,
  reels = [],
  posts = [],
  onOpenReel,
  onOpenPost,
  onOpenProfile,
  onToast,
}: MessagesAndNotesViewProps) {
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [noteContent, setNoteContent] = useState('');
  const [noteMusic, setNoteMusic] = useState('');
  const [noteMusicArtwork, setNoteMusicArtwork] = useState<string | null>(null);
  const [noteMusicQuery, setNoteMusicQuery] = useState('');
  const [noteMusicResults, setNoteMusicResults] = useState<ItunesTrack[]>([]);
  const [noteMusicLoading, setNoteMusicLoading] = useState(false);
  const [notePreviewTrackId, setNotePreviewTrackId] = useState<string | null>(null);
  const notePreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [savingNote, setSavingNote] = useState(false);

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [activePeer, setActivePeer] = useState<Profile | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [peerMenuOpen, setPeerMenuOpen] = useState(false);
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [previewVideoModal, setPreviewVideoModal] = useState<ParsedSharedVideoMessage | null>(null);
  const [chatDetailsOpen, setChatDetailsOpen] = useState(false);
  const [chatThemeId, setChatThemeId] = useState<ChatThemeId>('default_dark');
  const [mutedChatKeys, setMutedChatKeys] = useState<Set<string>>(() => loadMutedChatKeys());
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const messageElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeChatKey = activePeer ? getChatKey(currentUserId, activePeer.id) : null;
  const activeTheme = getThemeById(chatThemeId);
  const isActiveChatMuted = activeChatKey ? mutedChatKeys.has(activeChatKey) : false;

  const loadInboxAndNotes = async () => {
    setLoading(true);
    try {
      const nowIso = new Date().toISOString();
      const [notesRes, msgsRes, profsRes] = await Promise.all([
        supabase
          .from('notes')
          .select('*')
          .gt('expires_at', nowIso)
          .order('created_at', { ascending: false }),
        supabase
          .from('messages')
          .select('*')
          .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
          .order('created_at', { ascending: true }),
        supabase.from('profiles').select('*').neq('id', currentUserId).limit(40),
      ]);

      const profList = (profsRes.data || []) as Profile[];
      const profMap = new Map<string, Profile>();
      if (currentProfile) profMap.set(currentProfile.id, currentProfile);
      profList.forEach((p) => profMap.set(p.id, p));

      setProfiles(profList);
      setMessages((msgsRes.data || []) as MessageRow[]);
      setNotes(
        ((notesRes.data || []) as NoteRow[]).map((n) => ({
          ...n,
          profile: profMap.get(n.user_id),
        }))
      );

      if (initialPeerId) {
        const match = profMap.get(initialPeerId);
        if (match) setActivePeer(match);
        onClearInitialPeer?.();
      }
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInboxAndNotes();
    // Subscribe to realtime messages
    const channel = supabase
      .channel(`dm-${currentUserId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const incoming = payload.new as MessageRow;
          if (incoming.sender_id === currentUserId || incoming.receiver_id === currentUserId) {
            setMessages((prev) =>
              prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activePeer?.id]);

  useEffect(() => {
    onActivePeerChange?.(activePeer?.id || null);
    setInChatSearchOpen(false);
    setInChatSearchQuery('');
    setActiveMatchIdx(0);
    setChatDetailsOpen(false);
    return () => {
      onActivePeerChange?.(null);
    };
  }, [activePeer?.id, onActivePeerChange]);

  // Load & subscribe to real-time synced DM theme via Supabase `chat_settings`
  useEffect(() => {
    if (!activeChatKey) {
      setChatThemeId('default_dark');
      return;
    }
    let cancelled = false;
    const cached = loadChatThemeCache(activeChatKey);
    setChatThemeId(cached || 'default_dark');

    supabase
      .from('chat_settings')
      .select('theme_id')
      .eq('chat_key', activeChatKey)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled || error || !data?.theme_id) return;
        const resolved = getThemeById(data.theme_id).id;
        setChatThemeId(resolved);
        saveChatThemeCache(activeChatKey, resolved);
      });

    const themeChannel = supabase
      .channel(`chat-settings-${activeChatKey}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_settings',
          filter: `chat_key=eq.${activeChatKey}`,
        },
        (payload) => {
          const row = payload.new as { theme_id?: string } | undefined;
          if (!row?.theme_id) return;
          const resolved = getThemeById(row.theme_id).id;
          setChatThemeId(resolved);
          saveChatThemeCache(activeChatKey, resolved);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(themeChannel);
    };
  }, [activeChatKey]);

  const handleToggleMuteChat = () => {
    if (!activeChatKey) return;
    setMutedChatKeys((prev) => {
      const next = new Set(prev);
      if (next.has(activeChatKey)) {
        next.delete(activeChatKey);
        onToast('Notifications unmuted for this chat');
      } else {
        next.add(activeChatKey);
        onToast('Conversation muted');
      }
      saveMutedChatKeys(next);
      return next;
    });
  };

  const handleSelectTheme = async (themeId: ChatThemeId) => {
    if (!activePeer || !activeChatKey) return;
    const nextTheme = getThemeById(themeId);
    setChatThemeId(nextTheme.id);
    saveChatThemeCache(activeChatKey, nextTheme.id);

    try {
      const { error } = await supabase
        .from('chat_settings')
        .upsert(
          {
            chat_key: activeChatKey,
            theme_id: nextTheme.id,
          },
          { onConflict: 'chat_key' }
        );
      if (error) throw error;
    } catch (err) {
      onToast(
        `Applied locally (${formatError(err)})`,
        'info'
      );
    }

    if (!blockedByMeIds.has(activePeer.id) && !blockedMeIds.has(activePeer.id)) {
      const sysContent = formatThemeSystemMessage(nextTheme);
      try {
        const { data: sysMsg } = await supabase
          .from('messages')
          .insert({
            sender_id: currentUserId,
            receiver_id: activePeer.id,
            content: sysContent,
            is_read: false,
          })
          .select('*')
          .single();
        if (sysMsg) {
          setMessages((prev) =>
            prev.some((m) => m.id === (sysMsg as MessageRow).id)
              ? prev
              : [...prev, sysMsg as MessageRow]
          );
        }
      } catch {
        // Non-fatal if system event insert fails
      }
    }
    onToast(`Theme changed to ${nextTheme.name}`);
  };

  // Mark messages from active peer as read (optimistically in local state too)
  useEffect(() => {
    if (!activePeer) return;
    const unreadIds = messages
      .filter((m) => m.sender_id === activePeer.id && m.receiver_id === currentUserId && !m.is_read)
      .map((m) => m.id);
    if (unreadIds.length > 0) {
      const idSet = new Set(unreadIds);
      setMessages((prev) =>
        prev.map((m) => (idSet.has(m.id) ? { ...m, is_read: true } : m))
      );
      supabase.from('messages').update({ is_read: true }).in('id', unreadIds).then(() => {});
    }
  }, [activePeer, messages, currentUserId]);

  // Report live total unread DM count back to parent shell
  useEffect(() => {
    if (loading || !onUnreadCountChange) return;
    const unreadTotal = messages.filter(
      (m) =>
        m.receiver_id === currentUserId &&
        !m.is_read &&
        !blockedByMeIds.has(m.sender_id) &&
        !blockedMeIds.has(m.sender_id)
    ).length;
    onUnreadCountChange(unreadTotal);
  }, [messages, currentUserId, loading, blockedByMeIds, blockedMeIds, onUnreadCountChange]);

  const stopNotePreview = () => {
    if (notePreviewAudioRef.current) {
      notePreviewAudioRef.current.pause();
      notePreviewAudioRef.current.currentTime = 0;
    }
    setNotePreviewTrackId(null);
  };

  useEffect(() => {
    if (!showNoteEditor) {
      stopNotePreview();
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setNoteMusicLoading(true);
      try {
        const query = noteMusicQuery.trim() || 'arijit singh bollywood';
        const results = await searchItunesSongs(query, 12, controller.signal);
        if (!controller.signal.aborted) {
          setNoteMusicResults(results);
        }
      } catch {
        if (!controller.signal.aborted) {
          setNoteMusicResults([]);
        }
      } finally {
        if (!controller.signal.aborted) setNoteMusicLoading(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [showNoteEditor, noteMusicQuery]);

  useEffect(() => {
    return () => {
      if (notePreviewAudioRef.current) {
        notePreviewAudioRef.current.pause();
      }
    };
  }, []);

  const toggleNotePreview = (track: ItunesTrack) => {
    const audio = notePreviewAudioRef.current;
    if (!audio || !track.previewUrl) return;
    if (notePreviewTrackId === track.id) {
      audio.pause();
      setNotePreviewTrackId(null);
    } else {
      audio.src = track.previewUrl;
      audio.play().catch(() => {});
      setNotePreviewTrackId(track.id);
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = noteContent.trim();
    if (!content) return;
    setSavingNote(true);
    try {
      await supabase.from('notes').delete().eq('user_id', currentUserId);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('notes')
        .insert({
          user_id: currentUserId,
          content,
          music_name: noteMusic.trim() || null,
          expires_at: expiresAt,
        })
        .select('*')
        .single();
      if (error) throw error;
      setNotes((prev) => [
        { ...(data as NoteRow), profile: currentProfile || undefined },
        ...prev.filter((n) => n.user_id !== currentUserId),
      ]);
      stopNotePreview();
      setNoteContent('');
      setNoteMusic('');
      setNoteMusicArtwork(null);
      setNoteMusicQuery('');
      setShowNoteEditor(false);
      onToast('Note shared for 24 hours');
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const isBlockedByMe = (userId: string) => blockedByMeIds.has(userId);
  const isBlockedMe = (userId: string) => blockedMeIds.has(userId);
  const activePeerBlockedByMe = activePeer ? isBlockedByMe(activePeer.id) : false;
  const activePeerBlockedMe = activePeer ? isBlockedMe(activePeer.id) : false;

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer || !draft.trim() || sending) return;
    if (activePeerBlockedByMe || activePeerBlockedMe) {
      onToast(
        activePeerBlockedByMe
          ? 'Unblock this account to send a message.'
          : "You can't message this account.",
        'error'
      );
      return;
    }
    setSending(true);
    const content = draft.trim();
    try {
      const { data, error } = await supabase
        .from('messages')
        .insert({
          sender_id: currentUserId,
          receiver_id: activePeer.id,
          content,
          is_read: false,
        })
        .select('*')
        .single();
      if (error) throw error;
      setMessages((prev) =>
        prev.some((m) => m.id === (data as MessageRow).id) ? prev : [...prev, data as MessageRow]
      );
      setDraft('');
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setSending(false);
    }
  };

  const handleConfirmBlock = async () => {
    if (!activePeer) return;
    setBlocking(true);
    try {
      await onBlockUser(activePeer.id);
      setBlockConfirmOpen(false);
      setPeerMenuOpen(false);
    } finally {
      setBlocking(false);
    }
  };

  const myNote = notes.find((n) => n.user_id === currentUserId);
  const otherNotes = notes.filter(
    (n) =>
      n.user_id !== currentUserId &&
      !blockedByMeIds.has(n.user_id) &&
      !blockedMeIds.has(n.user_id)
  );

  const threadMessages = activePeer
    ? messages.filter(
        (m) =>
          (m.sender_id === currentUserId && m.receiver_id === activePeer.id) ||
          (m.sender_id === activePeer.id && m.receiver_id === currentUserId)
      )
    : [];

  const visibleProfiles = profiles.filter(
    (p) => !blockedMeIds.has(p.id)
  );

  const filteredProfiles = searchQuery.trim()
    ? visibleProfiles.filter(
        (p) =>
          !blockedByMeIds.has(p.id) &&
          (p.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (p.full_name || '').toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : visibleProfiles.filter((p) => {
        if (!blockedByMeIds.has(p.id)) return true;
        // Keep blocked peer visible only if there's an existing chat thread or active selection
        return activePeer?.id === p.id || messages.some((m) => m.sender_id === p.id || m.receiver_id === p.id);
      });

  const getLastMessage = (peerId: string): MessageRow | undefined => {
    const conv = messages.filter(
      (m) =>
        (m.sender_id === currentUserId && m.receiver_id === peerId) ||
        (m.sender_id === peerId && m.receiver_id === currentUserId)
    );
    return conv[conv.length - 1];
  };

  const getUnreadCount = (peerId: string): number =>
    messages.filter(
      (m) => m.sender_id === peerId && m.receiver_id === currentUserId && !m.is_read
    ).length;

  const matchedMessageIds =
    inChatSearchOpen && inChatSearchQuery.trim()
      ? threadMessages
          .filter((m) => {
            if (parseThemeSystemMessage(m.content)) return false;
            return m.content.toLowerCase().includes(inChatSearchQuery.trim().toLowerCase());
          })
          .map((m) => m.id)
      : [];

  const jumpToMatch = (idx: number) => {
    if (matchedMessageIds.length === 0) return;
    const wrapped = (idx + matchedMessageIds.length) % matchedMessageIds.length;
    setActiveMatchIdx(wrapped);
    const id = matchedMessageIds[wrapped];
    const el = messageElsRef.current.get(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="max-w-5xl mx-auto w-full flex-1 min-h-0 flex lg:border-x lg:border-[#1D1D26] overflow-hidden">
      {/* Left Sidebar: Notes Tray + Conversation List */}
      <div
        className={`w-full h-full lg:w-[340px] lg:border-r lg:border-[#1D1D26] flex flex-col bg-[#050507] min-h-0 ${
          activePeer ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="px-4 py-4 border-b border-[#1D1D26] flex items-center justify-between">
          <h1 className="text-lg font-bold text-[#F5F5F7]">Messages</h1>
          <button
            type="button"
            onClick={() => setShowNoteEditor(true)}
            className="text-xs font-semibold text-[#EC4899] hover:text-[#FF6B2B] cursor-pointer"
          >
            {myNote ? 'Update note' : 'Leave a note'}
          </button>
        </div>

        {/* 24h Notes Tray */}
        <div className="px-4 py-4 border-b border-[#1D1D26] overflow-x-auto no-scrollbar">
          <div className="flex items-start gap-4 min-w-max">
            <button
              type="button"
              onClick={() => setShowNoteEditor(true)}
              className="flex flex-col items-center w-[74px] cursor-pointer shrink-0"
            >
              <div className="mb-1.5 min-h-[26px] max-w-[78px] px-2 py-1 rounded-xl bg-[#18181F] border border-[#2A2A36] text-[10px] text-[#E4E4EC] line-clamp-2 text-center leading-tight">
                {myNote ? myNote.content : 'Note...'}
              </div>
              <div className="relative">
                <Avatar src={currentProfile?.avatar_url} username={currentProfile?.username} size={52} />
                <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full jovix-gradient border-2 border-[#050507] flex items-center justify-center text-white">
                  <Plus className="w-3 h-3 stroke-[3]" />
                </span>
              </div>
              <span className="text-[11px] text-[#9494A3] mt-1 truncate w-full text-center">
                Your note
              </span>
            </button>

            {otherNotes.map((note) => (
              <button
                key={note.id}
                type="button"
                onClick={() => note.profile && setActivePeer(note.profile)}
                className="flex flex-col items-center w-[74px] cursor-pointer shrink-0"
              >
                <div className="mb-1.5 min-h-[26px] max-w-[82px] px-2 py-1 rounded-xl bg-[#18181F] border border-[#2C2C38] text-[10px] text-[#F5F5F7] line-clamp-2 text-center leading-tight">
                  {note.content}
                  {note.music_name && (
                    <span className="block text-[9px] text-[#EC4899] truncate mt-0.5">
                      {note.music_name}
                    </span>
                  )}
                </div>
                <Avatar src={note.profile?.avatar_url} username={note.profile?.username} size={52} ring />
                <span className="text-[11px] text-[#F5F5F7] mt-1 truncate w-full text-center">
                  {note.profile?.username || 'user'}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Search Conversations */}
        <div className="px-4 py-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#656575] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search people..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#14141B] border border-[#24242E] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
            />
          </div>
        </div>

        {/* People List */}
        <div className="flex-1 overflow-y-auto px-2 pb-24 lg:pb-4 space-y-1">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-5 h-5 animate-spin text-[#9494A3]" />
            </div>
          ) : filteredProfiles.length === 0 ? (
            <p className="text-xs text-[#9494A3] text-center py-10 px-4">
              No other profiles found yet. Invite friends to join Jovix to chat in real time.
            </p>
          ) : (
            filteredProfiles.map((p) => {
              const last = getLastMessage(p.id);
              const unreadCount = getUnreadCount(p.id);
              const isUnread = unreadCount > 0;
              const isSelected = activePeer?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePeer(p)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#18181F]'
                      : isUnread
                      ? 'bg-[#12121A] hover:bg-[#171722]'
                      : 'hover:bg-[#111117]'
                  }`}
                >
                  <div className="relative shrink-0">
                    <Avatar src={p.avatar_url} username={p.username} size={46} />
                    {isUnread && (
                      <span
                        className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full jovix-gradient border-2 border-[#050507]"
                        aria-label="Unread messages"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm truncate ${
                          isUnread ? 'font-extrabold text-white' : 'font-semibold text-[#F5F5F7]'
                        }`}
                      >
                        {p.username}
                      </span>
                      {last && (
                        <span
                          className={`text-[11px] shrink-0 ${
                            isUnread ? 'text-[#EC4899] font-semibold' : 'text-[#6E6E7F]'
                          }`}
                        >
                          {timeAgo(last.created_at)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p
                        className={`text-xs truncate ${
                          isUnread ? 'font-semibold text-white' : 'text-[#9494A3]'
                        }`}
                      >
                        {last
                          ? (() => {
                              const themeEvt = parseThemeSystemMessage(last.content);
                              if (themeEvt) {
                                return `Changed the theme to ${themeEvt.themeName}`;
                              }
                              const parsed = parseSharedVideoMessage(last.content, reels, posts);
                              if (parsed) {
                                return parsed.isReel ? 'Shared a reel' : 'Shared a video';
                              }
                              return last.content;
                            })()
                          : p.full_name || 'Tap to message'}
                      </p>
                      {isUnread && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full jovix-gradient text-[10px] font-bold text-white flex items-center justify-center tabular-nums shrink-0">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Live 1-on-1 Chat Thread with real-time synced theme */}
      <div
        className={`relative flex-1 flex flex-col h-full min-h-0 overflow-hidden ${
          activePeer ? 'flex' : 'hidden lg:flex'
        }`}
        style={{ background: activePeer ? activeTheme.wallpaperBackground : '#050507' }}
      >
        {activePeer ? (
          <>
            {/* Ambient wallpaper pattern overlay (hearts / neon grid / subtle stars) */}
            {activeTheme.wallpaperPattern === 'hearts' && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
                {[
                  { left: '10%', top: '16%', size: 22, delay: '0s' },
                  { left: '78%', top: '22%', size: 18, delay: '1.2s' },
                  { left: '22%', top: '48%', size: 16, delay: '2.4s' },
                  { left: '84%', top: '58%', size: 24, delay: '0.8s' },
                  { left: '14%', top: '76%', size: 20, delay: '1.9s' },
                  { left: '62%', top: '82%', size: 15, delay: '3.1s' },
                  { left: '48%', top: '32%', size: 14, delay: '2.7s' },
                ].map((h, i) => (
                  <Heart
                    key={i}
                    style={{
                      left: h.left,
                      top: h.top,
                      width: h.size,
                      height: h.size,
                      animationDelay: h.delay,
                    }}
                    className="absolute fill-[#FB7185] text-[#FB7185] animate-float-heart"
                  />
                ))}
              </div>
            )}
            {activeTheme.wallpaperPattern === 'grid' && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none z-0 opacity-25"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(139,92,246,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(6,182,212,0.20) 1px, transparent 1px)',
                  backgroundSize: '36px 36px',
                }}
              />
            )}
            {activeTheme.wallpaperPattern === 'stars' && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none z-0 opacity-35"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(251,191,36,0.5) 1px, transparent 1px), radial-gradient(rgba(245,158,11,0.3) 1px, transparent 1px)',
                  backgroundSize: '42px 42px',
                  backgroundPosition: '0 0, 21px 21px',
                }}
              />
            )}

            {/* Chat Top Header — avatar & name clickable to open ChatDetailsModal */}
            <div
              className="relative z-20 shrink-0 px-4 py-3 border-b backdrop-blur-md flex items-center justify-between gap-3"
              style={{
                backgroundColor: activeTheme.headerBackground,
                borderColor: activeTheme.borderColor,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    setActivePeer(null);
                    setPeerMenuOpen(false);
                  }}
                  className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-white/10 cursor-pointer shrink-0"
                  aria-label="Back to inbox"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setChatDetailsOpen(true)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-xl py-0.5 pr-2 hover:bg-white/5 transition-colors cursor-pointer"
                  aria-label={`Open chat details for ${activePeer.username}`}
                >
                  <Avatar src={activePeer.avatar_url} username={activePeer.username} size={38} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {activePeer.username}
                    </p>
                    <p className="text-[11px] truncate" style={{ color: activeTheme.accentColor }}>
                      {activePeer.full_name || 'Tap for chat details'}
                    </p>
                  </div>
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0 relative">
                {!activePeerBlockedByMe && !activePeerBlockedMe && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, 'audio')}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-white/10 transition-colors cursor-pointer"
                      aria-label={`Audio call ${activePeer.username}`}
                      title="Audio call"
                    >
                      <Phone className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, 'video')}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-white/10 transition-colors cursor-pointer"
                      aria-label={`Video call ${activePeer.username}`}
                      title="Video call"
                    >
                      <Video className="w-[19px] h-[19px]" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setPeerMenuOpen((v) => !v)}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-white/10 cursor-pointer"
                  aria-label="Conversation options"
                >
                  <MoreVertical className="w-5 h-5" />
                </button>

                {peerMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setPeerMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-11 z-30 w-44 bg-[#14141B] border border-[#2C2C38] rounded-xl shadow-2xl overflow-hidden py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPeerMenuOpen(false);
                          setChatDetailsOpen(true);
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-[#F5F5F7] hover:bg-[#1F1F2B] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Search className="w-4 h-4 text-[#9494A3]" />
                        <span>Chat details</span>
                      </button>
                      {activePeerBlockedByMe ? (
                        <button
                          type="button"
                          onClick={async () => {
                            setPeerMenuOpen(false);
                            await onUnblockUser(activePeer.id);
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-[#F5F5F7] hover:bg-[#1F1F2B] flex items-center gap-2.5 cursor-pointer"
                        >
                          <Ban className="w-4 h-4 text-[#9494A3]" />
                          <span>Unblock</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPeerMenuOpen(false);
                            setBlockConfirmOpen(true);
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-sm font-semibold text-[#EF4444] hover:bg-[#2B1217] flex items-center gap-2.5 cursor-pointer"
                        >
                          <Ban className="w-4 h-4" />
                          <span>Block</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* In-chat message search bar (opened from ChatDetailsModal) */}
            {inChatSearchOpen && (
              <div
                className="relative z-20 shrink-0 px-3 py-2 border-b flex items-center gap-2 backdrop-blur-md"
                style={{
                  backgroundColor: activeTheme.headerBackground,
                  borderColor: activeTheme.borderColor,
                }}
              >
                <Search className="w-4 h-4 text-[#9494A3] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={inChatSearchQuery}
                  onChange={(e) => {
                    setInChatSearchQuery(e.target.value);
                    setActiveMatchIdx(0);
                  }}
                  placeholder="Search in conversation..."
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-[#9494A3] focus:outline-none"
                />
                {inChatSearchQuery.trim() && (
                  <span className="text-[11px] text-[#9494A3] tabular-nums shrink-0">
                    {matchedMessageIds.length > 0
                      ? `${activeMatchIdx + 1}/${matchedMessageIds.length}`
                      : '0'}
                  </span>
                )}
                {matchedMessageIds.length > 1 && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => jumpToMatch(activeMatchIdx - 1)}
                      className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
                      aria-label="Previous match"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToMatch(activeMatchIdx + 1)}
                      className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
                      aria-label="Next match"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setInChatSearchOpen(false);
                    setInChatSearchQuery('');
                  }}
                  className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-[#9494A3] hover:text-white cursor-pointer shrink-0"
                  aria-label="Close search"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Message Thread */}
            <div className="relative z-10 flex-1 overflow-y-auto px-4 py-4 space-y-2.5 min-h-0">
              {threadMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-10">
                  <Avatar src={activePeer.avatar_url} username={activePeer.username} size={64} />
                  <p className="text-sm font-semibold text-white mt-3">
                    {activePeer.full_name || activePeer.username}
                  </p>
                  <p className="text-xs text-[#A5A5B4] mt-1">
                    Send a message to start your conversation.
                  </p>
                </div>
              ) : (
                threadMessages.map((m) => {
                  const mine = m.sender_id === currentUserId;
                  const themeEvent = parseThemeSystemMessage(m.content);
                  if (themeEvent) {
                    return (
                      <div key={m.id} className="flex justify-center py-1.5">
                        <span
                          className="px-3.5 py-1 rounded-full text-[11px] font-medium backdrop-blur-sm border border-white/10"
                          style={{
                            backgroundColor: activeTheme.systemPillBackground,
                            color: activeTheme.systemTextColor,
                          }}
                        >
                          {mine
                            ? `You changed the theme to ${themeEvent.themeName}`
                            : `@${activePeer.username} changed the theme to ${themeEvent.themeName}`}
                        </span>
                      </div>
                    );
                  }

                  const sharedVideo = parseSharedVideoMessage(m.content, reels, posts);
                  const sharedImage = !sharedVideo ? parseSharedImageUrl(m.content) : null;
                  const isSearchMatch = matchedMessageIds.includes(m.id);
                  const isFocusedMatch = matchedMessageIds[activeMatchIdx] === m.id;

                  return (
                    <div
                      key={m.id}
                      ref={(el) => {
                        if (el) messageElsRef.current.set(m.id, el);
                        else messageElsRef.current.delete(m.id);
                      }}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      {sharedVideo ? (
                        <DmVideoCard
                          card={sharedVideo}
                          mine={mine}
                          onOpen={() => setPreviewVideoModal(sharedVideo)}
                        />
                      ) : sharedImage ? (
                        <div
                          className={`max-w-[72%] rounded-2xl overflow-hidden border shadow-lg ${
                            mine ? 'rounded-br-sm border-white/20' : 'rounded-bl-sm border-white/15'
                          } ${isFocusedMatch ? 'ring-2 ring-[#FACC15]' : ''}`}
                        >
                          <img
                            src={sharedImage}
                            alt="Shared in chat"
                            referrerPolicy="no-referrer"
                            className="w-full max-h-[260px] object-cover"
                          />
                        </div>
                      ) : (
                        <div
                          style={
                            mine
                              ? {
                                  background: activeTheme.senderBubbleBackground,
                                  color: activeTheme.senderTextColor,
                                }
                              : {
                                  backgroundColor: activeTheme.receiverBubbleBackground,
                                  borderColor: activeTheme.receiverBorderColor,
                                  color: activeTheme.receiverTextColor,
                                }
                          }
                          className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words shadow-sm ${
                            mine ? 'rounded-br-sm' : 'border rounded-bl-sm'
                          } ${
                            isFocusedMatch
                              ? 'ring-2 ring-[#FACC15]'
                              : isSearchMatch
                              ? 'ring-1 ring-white/50'
                              : ''
                          }`}
                        >
                          {m.content}
                        </div>
                      )}
                      <span className="text-[10px] text-white/45 mt-1 px-1">
                        {timeAgo(m.created_at)}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {activePeerBlockedByMe ? (
              <div
                className="relative z-20 shrink-0 px-4 py-4 pb-[max(12px,env(safe-area-inset-bottom))] border-t flex flex-col items-center justify-center gap-2.5 text-center backdrop-blur-md"
                style={{
                  backgroundColor: activeTheme.inputBarBackground,
                  borderColor: activeTheme.borderColor,
                }}
              >
                <p className="text-sm font-medium text-[#E4E4EC]">
                  You blocked this account
                </p>
                <p className="text-xs text-[#9494A3]">
                  Unblock @{activePeer.username} to send or receive messages.
                </p>
                <button
                  type="button"
                  onClick={() => onUnblockUser(activePeer.id)}
                  className="px-5 h-9 rounded-xl bg-[#1F1F29] hover:bg-[#2A2A38] border border-[#343442] text-xs font-semibold text-[#F5F5F7] cursor-pointer"
                >
                  Unblock
                </button>
              </div>
            ) : activePeerBlockedMe ? (
              <div
                className="relative z-20 shrink-0 px-4 py-4 pb-[max(12px,env(safe-area-inset-bottom))] border-t text-center backdrop-blur-md"
                style={{
                  backgroundColor: activeTheme.inputBarBackground,
                  borderColor: activeTheme.borderColor,
                }}
              >
                <p className="text-xs font-medium text-[#9494A3]">
                  You can&apos;t message this account.
                </p>
              </div>
            ) : (
              <form
                onSubmit={sendMessage}
                className="relative z-20 shrink-0 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] border-t flex items-center gap-2.5 backdrop-blur-md"
                style={{
                  backgroundColor: activeTheme.inputBarBackground,
                  borderColor: activeTheme.borderColor,
                }}
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Message..."
                  className="flex-1 h-11 px-4 rounded-full bg-white/10 border border-white/15 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-white/40"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  style={{
                    background: activeTheme.sendButtonBackground,
                    color: activeTheme.sendButtonTextColor,
                  }}
                  className="w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0 shadow-md"
                  aria-label="Send message"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            )}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8">
            <EmptyState
              icon={<MessageSquare className="w-6 h-6" />}
              title="Direct messages"
              description="Select someone from your inbox to chat in real time via Supabase."
            />
          </div>
        )}
      </div>

      {/* Leave a Note Modal with live searchable iTunes music preview */}
      <audio
        ref={notePreviewAudioRef}
        onEnded={() => setNotePreviewTrackId(null)}
        className="hidden"
      />
      {showNoteEditor && (
        <div
          className="fixed inset-0 z-[105] bg-black/75 backdrop-blur-sm flex items-center justify-center px-4 py-6"
          onClick={() => {
            stopNotePreview();
            setShowNoteEditor(false);
          }}
        >
          <form
            onSubmit={handleSaveNote}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#0F0F13] border border-[#24242E] rounded-2xl p-5 space-y-3.5 animate-slide-up max-h-[90dvh] flex flex-col"
          >
            <div className="flex items-center justify-between shrink-0">
              <h3 className="text-sm font-semibold text-[#F5F5F7]">Leave a 24-hour note</h3>
              <button
                type="button"
                onClick={() => {
                  stopNotePreview();
                  setShowNoteEditor(false);
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#9494A3] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative shrink-0">
              <input
                type="text"
                maxLength={60}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Share a quick thought..."
                autoFocus
                className="w-full h-11 pl-3.5 pr-12 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-medium text-[#6E6E7F] tabular-nums">
                {noteContent.length}/60
              </span>
            </div>

            {/* Selected track chip */}
            {noteMusic && (
              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#181822] border border-[#EC4899]/40 shrink-0">
                {noteMusicArtwork ? (
                  <img
                    src={noteMusicArtwork}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-lg jovix-gradient flex items-center justify-center text-white shrink-0">
                    <Music className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{noteMusic}</p>
                  <p className="text-[10px] text-[#EC4899]">Attached to note</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopNotePreview();
                    setNoteMusic('');
                    setNoteMusicArtwork(null);
                  }}
                  className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-[#9494A3] hover:text-white cursor-pointer"
                  aria-label="Remove note music"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Music Search Input */}
            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 text-[#9494A3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={noteMusicQuery}
                onChange={(e) => setNoteMusicQuery(e.target.value)}
                placeholder="Search a song for your note..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#18181F] border border-[#262632] text-xs text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
              />
            </div>

            {/* Searchable iTunes tracks with inline Play/Pause preview */}
            <div className="flex-1 min-h-[120px] max-h-[210px] overflow-y-auto space-y-1 pr-0.5">
              {noteMusicLoading ? (
                <div className="flex items-center justify-center py-8 gap-2 text-xs text-[#9494A3]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#EC4899]" />
                  <span>Searching music...</span>
                </div>
              ) : noteMusicResults.length === 0 ? (
                <p className="text-xs text-[#6E6E7F] text-center py-6">
                  No songs found. Try another search.
                </p>
              ) : (
                noteMusicResults.map((track) => {
                  const fullLabel = `${track.title} - ${track.artist}`;
                  const selected = noteMusic === fullLabel;
                  const previewing = notePreviewTrackId === track.id;
                  return (
                    <div
                      key={track.id}
                      onClick={() => {
                        setNoteMusic(fullLabel);
                        setNoteMusicArtwork(track.artworkUrl || null);
                      }}
                      className={`flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#22162A] border border-[#EC4899]/50'
                          : 'hover:bg-[#18181F] border border-transparent'
                      }`}
                    >
                      {track.artworkUrl ? (
                        <img
                          src={track.artworkUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-[#24242E] flex items-center justify-center shrink-0">
                          <Music className="w-4 h-4 text-[#EC4899]" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#F5F5F7] truncate">
                          {track.title}
                        </p>
                        <p className="text-[11px] text-[#9494A3] truncate">{track.artist}</p>
                      </div>
                      {track.previewUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleNotePreview(track);
                          }}
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            previewing
                              ? 'jovix-gradient text-white'
                              : 'bg-[#23232E] text-white/85 hover:bg-[#2F2F3D]'
                          }`}
                          aria-label={previewing ? 'Pause preview' : 'Play preview'}
                        >
                          {previewing ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5 ml-0.5" />
                          )}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="submit"
              disabled={!noteContent.trim() || savingNote}
              className="w-full h-11 rounded-xl jovix-gradient text-white text-sm font-semibold disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 shrink-0"
            >
              {savingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Share note'}
            </button>
          </form>
        </div>
      )}

      {/* Block Confirmation Modal */}
      {blockConfirmOpen && activePeer && (
        <div
          className="fixed inset-0 z-[110] bg-black/75 backdrop-blur-sm flex items-center justify-center px-4"
          onClick={() => !blocking && setBlockConfirmOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-[#14141B] border border-[#2C2C38] rounded-2xl overflow-hidden text-center animate-slide-up"
          >
            <div className="p-5 space-y-2">
              <h3 className="text-base font-bold text-[#F5F5F7]">
                Block @{activePeer.username}?
              </h3>
              <p className="text-xs text-[#9494A3] leading-relaxed">
                They won&apos;t be able to find your profile, posts, reels, or stories, and any follow or Close Friends connections will be removed.
              </p>
            </div>
            <div className="border-t border-[#24242E]">
              <button
                type="button"
                disabled={blocking}
                onClick={handleConfirmBlock}
                className="w-full h-12 text-sm font-bold text-[#EF4444] hover:bg-[#2B1217] cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {blocking ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Block'}
              </button>
            </div>
            <div className="border-t border-[#24242E]">
              <button
                type="button"
                disabled={blocking}
                onClick={() => setBlockConfirmOpen(false)}
                className="w-full h-12 text-sm font-medium text-[#E4E4EC] hover:bg-[#1C1C26] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Instagram-style Chat Details & Theme Picker Modal */}
      {chatDetailsOpen && activePeer && (
        <ChatDetailsModal
          peer={activePeer}
          messages={threadMessages}
          reels={reels}
          posts={posts}
          currentTheme={activeTheme}
          isMuted={isActiveChatMuted}
          isBlockedByMe={activePeerBlockedByMe}
          isBlockedMe={activePeerBlockedMe}
          onClose={() => setChatDetailsOpen(false)}
          onOpenProfile={(peerId) => {
            onOpenProfile?.(peerId);
          }}
          onStartSearch={() => setInChatSearchOpen(true)}
          onToggleMute={handleToggleMuteChat}
          onSelectTheme={handleSelectTheme}
          onOpenVideo={(card) => setPreviewVideoModal(card)}
          onRequestBlock={() => setBlockConfirmOpen(true)}
          onUnblock={() => onUnblockUser(activePeer.id)}
        />
      )}

      {/* Full-Screen Instagram DM-style Video Player Modal */}
      {previewVideoModal && (
        <FullScreenDmVideoPlayer
          card={previewVideoModal}
          onClose={() => setPreviewVideoModal(null)}
          onOpenInReels={
            previewVideoModal.reelId && onOpenReel
              ? () => {
                  const id = previewVideoModal.reelId!;
                  setPreviewVideoModal(null);
                  onOpenReel(id);
                }
              : undefined
          }
          onOpenInPost={
            !previewVideoModal.reelId && previewVideoModal.postId && onOpenPost
              ? () => {
                  const id = previewVideoModal.postId!;
                  setPreviewVideoModal(null);
                  onOpenPost(id);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function formatVideoTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function FullScreenDmVideoPlayer({
  card,
  onClose,
  onOpenInReels,
  onOpenInPost,
}: {
  card: ParsedSharedVideoMessage;
  onClose: () => void;
  onOpenInReels?: () => void;
  onOpenInPost?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [flashIcon, setFlashIcon] = useState<'play' | 'pause' | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === ' ') {
        e.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = false;
    setIsMuted(false);
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise
        .then(() => {
          setIsPlaying(true);
        })
        .catch(() => {
          // Graceful fallback if browser blocks unmuted autoplay
          el.muted = true;
          setIsMuted(true);
          el.play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        });
    }
  }, [card.videoUrl]);

  const showTransientIcon = (kind: 'play' | 'pause') => {
    setFlashIcon(kind);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlashIcon(null), 550);
  };

  const togglePlayPause = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setIsPlaying(true);
      showTransientIcon('play');
    } else {
      el.pause();
      setIsPlaying(false);
      showTransientIcon('pause');
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    const next = !isMuted;
    setIsMuted(next);
    if (el) el.muted = next;
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    setCurrentTime(nextTime);
    if (videoRef.current) {
      videoRef.current.currentTime = nextTime;
    }
  };

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-[150] bg-black flex flex-col justify-between overflow-hidden select-none">
      {/* Full-screen video surface — tap anywhere to play/pause */}
      <video
        ref={videoRef}
        src={card.videoUrl}
        playsInline
        loop
        autoPlay
        muted={isMuted}
        onClick={togglePlayPause}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => {
          if (!isSeeking) setCurrentTime(e.currentTarget.currentTime || 0);
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        className="absolute inset-0 w-full h-full object-contain bg-black cursor-pointer"
      />

      {/* Top & bottom readability scrims */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/80 via-black/35 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/50 to-transparent pointer-events-none" />

      {/* Top bar: Close (X) on top-left, Sound toggle on top-right */}
      <div className="relative z-20 flex items-center justify-between px-4 pt-4 pt-safe">
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/80 active:scale-95 transition-all cursor-pointer"
          aria-label="Close video player"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/10 text-xs font-semibold text-white/90">
          <Film className="w-3.5 h-3.5 text-[#EC4899]" />
          <span>{card.isReel ? 'Reel' : 'Video'}</span>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/80 active:scale-95 transition-all cursor-pointer"
          aria-label={isMuted ? 'Unmute video' : 'Mute video'}
        >
          {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Center play/pause indicator */}
      {(!isPlaying || flashIcon) && (
        <div
          onClick={togglePlayPause}
          className="relative z-10 self-center flex items-center justify-center w-18 h-18 rounded-full bg-black/55 backdrop-blur-md border border-white/25 text-white cursor-pointer transition-opacity"
          aria-hidden="true"
        >
          {!isPlaying || flashIcon === 'pause' ? (
            <Play className="w-8 h-8 ml-1 fill-white" />
          ) : (
            <Pause className="w-8 h-8" />
          )}
        </div>
      )}

      {/* Bottom area: creator info, caption, and interactive seekbar */}
      <div className="relative z-20 px-4 pb-6 pb-safe space-y-3.5">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            {card.creatorUsername && (
              <div className="flex items-center gap-2.5">
                <Avatar src={card.creatorAvatarUrl} username={card.creatorUsername} size={34} ring />
                <span className="text-sm font-bold text-white truncate">
                  @{card.creatorUsername}
                </span>
              </div>
            )}
            {card.caption && (
              <p className="text-sm text-white/95 leading-snug line-clamp-3 break-words">
                {card.caption}
              </p>
            )}
          </div>

          {(onOpenInReels || onOpenInPost) && (
            <button
              type="button"
              onClick={onOpenInReels || onOpenInPost}
              className="shrink-0 h-8 px-3 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-[11px] font-semibold text-white cursor-pointer"
            >
              {onOpenInReels ? 'Open in Reels' : 'View post'}
            </button>
          )}
        </div>

        {/* Progress seekbar */}
        <div className="space-y-1.5">
          <div className="relative h-5 flex items-center">
            <div className="w-full h-1 rounded-full bg-white/25 overflow-hidden pointer-events-none">
              <div
                className="h-full jovix-gradient"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.05}
              value={Math.min(currentTime, duration || 100)}
              onChange={handleSeek}
              onPointerDown={() => setIsSeeking(true)}
              onPointerUp={() => setIsSeeking(false)}
              onPointerCancel={() => setIsSeeking(false)}
              aria-label="Seek video progress"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div
              className="w-3.5 h-3.5 rounded-full bg-white shadow-md border border-[#EC4899] pointer-events-none absolute -translate-x-1/2"
              style={{ left: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-medium text-white/75 tabular-nums">
            <span>{formatVideoTime(currentTime)}</span>
            <button
              type="button"
              onClick={togglePlayPause}
              className="inline-flex items-center gap-1 text-white/90 hover:text-white cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-white" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <span>{formatVideoTime(duration)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function DmVideoCard({
  card,
  mine,
  onOpen,
}: {
  card: ParsedSharedVideoMessage;
  mine: boolean;
  onOpen: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    const next = !muted;
    setMuted(next);
    if (el) el.muted = next;
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`group relative w-[214px] sm:w-[238px] aspect-[9/14] rounded-2xl overflow-hidden bg-black border shadow-xl cursor-pointer transition-transform active:scale-[0.985] ${
        mine ? 'border-[#EC4899]/50 rounded-br-sm' : 'border-[#2E2E3B] rounded-bl-sm'
      }`}
      aria-label={
        card.creatorUsername
          ? `Open ${card.isReel ? 'reel' : 'video'} by @${card.creatorUsername}`
          : `Open shared ${card.isReel ? 'reel' : 'video'}`
      }
    >
      <video
        ref={videoRef}
        src={card.videoUrl}
        playsInline
        loop
        muted={muted}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="w-full h-full object-cover bg-[#0B0B10]"
      />

      {/* Top gradient + creator badge */}
      <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/80 via-black/35 to-transparent pointer-events-none" />
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 min-w-0 px-2 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15">
          {card.creatorUsername ? (
            <>
              <Avatar src={card.creatorAvatarUrl} username={card.creatorUsername} size={18} />
              <span className="text-[11px] font-semibold text-white truncate">
                @{card.creatorUsername}
              </span>
            </>
          ) : (
            <>
              <Film className="w-3 h-3 text-[#EC4899] shrink-0" />
              <span className="text-[11px] font-semibold text-white truncate">
                {card.isReel ? 'Reel' : 'Video'}
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={toggleMute}
          className="w-7 h-7 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white shrink-0 cursor-pointer hover:bg-black/80"
          aria-label={muted ? 'Unmute video preview' : 'Mute video preview'}
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Center play/pause preview control */}
      <button
        type="button"
        onClick={togglePlay}
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-black/55 backdrop-blur-md border border-white/25 flex items-center justify-center text-white transition-opacity cursor-pointer hover:bg-black/75 ${
          playing ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
        }`}
        aria-label={playing ? 'Pause preview' : 'Play preview'}
      >
        {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5 fill-white" />}
      </button>

      {/* Bottom gradient + caption + open pill */}
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />
      <div className="absolute inset-x-2.5 bottom-2.5 space-y-1.5">
        {card.caption && (
          <p className="text-[11px] text-white/95 line-clamp-2 leading-snug font-medium">
            {card.caption}
          </p>
        )}
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] font-bold text-white">
          <Film className="w-3 h-3 text-[#EC4899]" />
          <span>Tap to play</span>
        </div>
      </div>
    </div>
  );
}
