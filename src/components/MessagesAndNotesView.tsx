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
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { timeAgo, formatError } from '../lib/helpers';
import type { CallType } from '../lib/webrtcCall';
import type { MessageRow, NoteRow, Profile } from '../types/database';
import { Avatar, EmptyState } from './JovixPrimitives';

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
  onToast,
}: MessagesAndNotesViewProps) {
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [noteContent, setNoteContent] = useState('');
  const [noteMusic, setNoteMusic] = useState('');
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
  const endRef = useRef<HTMLDivElement | null>(null);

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
    return () => {
      onActivePeerChange?.(null);
    };
  }, [activePeer?.id, onActivePeerChange]);

  // Mark messages from active peer as read
  useEffect(() => {
    if (!activePeer) return;
    const unreadIds = messages
      .filter((m) => m.sender_id === activePeer.id && m.receiver_id === currentUserId && !m.is_read)
      .map((m) => m.id);
    if (unreadIds.length > 0) {
      supabase.from('messages').update({ is_read: true }).in('id', unreadIds).then(() => {});
    }
  }, [activePeer, messages, currentUserId]);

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
      setNoteContent('');
      setNoteMusic('');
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

  return (
    <div className="max-w-5xl mx-auto lg:h-[100dvh] lg:flex lg:border-x lg:border-[#1D1D26]">
      {/* Left Sidebar: Notes Tray + Conversation List */}
      <div
        className={`w-full lg:w-[340px] lg:border-r lg:border-[#1D1D26] flex flex-col bg-[#050507] ${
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
              const isSelected = activePeer?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePeer(p)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#18181F]' : 'hover:bg-[#111117]'
                  }`}
                >
                  <Avatar src={p.avatar_url} username={p.username} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F5F5F7] truncate">
                        {p.username}
                      </span>
                      {last && (
                        <span className="text-[11px] text-[#6E6E7F] shrink-0">
                          {timeAgo(last.created_at)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9494A3] truncate mt-0.5">
                      {last ? last.content : p.full_name || 'Tap to message'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Live 1-on-1 Chat Thread */}
      <div
        className={`flex-1 flex flex-col bg-[#050507] h-[calc(100dvh-108px)] lg:h-full ${
          activePeer ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {activePeer ? (
          <>
            <div className="px-4 py-3 border-b border-[#1D1D26] flex items-center justify-between gap-3 relative">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setActivePeer(null);
                    setPeerMenuOpen(false);
                  }}
                  className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer shrink-0"
                  aria-label="Back to inbox"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <Avatar src={activePeer.avatar_url} username={activePeer.username} size={38} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F5F5F7] truncate">
                    {activePeer.username}
                  </p>
                  {activePeer.full_name && (
                    <p className="text-xs text-[#9494A3] truncate">{activePeer.full_name}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0 relative">
                {!activePeerBlockedByMe && !activePeerBlockedMe && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, 'audio')}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] hover:text-[#FF6B2B] transition-colors cursor-pointer"
                      aria-label={`Audio call ${activePeer.username}`}
                      title="Audio call"
                    >
                      <Phone className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, 'video')}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] hover:text-[#EC4899] transition-colors cursor-pointer"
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
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer"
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

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5">
              {threadMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-10">
                  <Avatar src={activePeer.avatar_url} username={activePeer.username} size={64} />
                  <p className="text-sm font-semibold text-[#F5F5F7] mt-3">
                    {activePeer.full_name || activePeer.username}
                  </p>
                  <p className="text-xs text-[#9494A3] mt-1">
                    Send a message to start your conversation.
                  </p>
                </div>
              ) : (
                threadMessages.map((m) => {
                  const mine = m.sender_id === currentUserId;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                          mine
                            ? 'jovix-gradient text-white rounded-br-sm'
                            : 'bg-[#18181F] text-[#F5F5F7] border border-[#24242E] rounded-bl-sm'
                        }`}
                      >
                        {m.content}
                      </div>
                      <span className="text-[10px] text-[#6E6E7F] mt-1 px-1">
                        {timeAgo(m.created_at)}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {activePeerBlockedByMe ? (
              <div className="px-4 py-4 border-t border-[#1D1D26] bg-[#0B0B10] flex flex-col items-center justify-center gap-2.5 text-center pb-safe">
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
              <div className="px-4 py-4 border-t border-[#1D1D26] bg-[#0B0B10] text-center pb-safe">
                <p className="text-xs font-medium text-[#9494A3]">
                  You can&apos;t message this account.
                </p>
              </div>
            ) : (
              <form
                onSubmit={sendMessage}
                className="px-4 py-3 border-t border-[#1D1D26] flex items-center gap-2.5 pb-safe"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Message..."
                  className="flex-1 h-11 px-4 rounded-full bg-[#14141B] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  className="w-11 h-11 rounded-full jovix-gradient text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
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

      {/* Leave a Note Modal */}
      {showNoteEditor && (
        <div
          className="fixed inset-0 z-[105] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
          onClick={() => setShowNoteEditor(false)}
        >
          <form
            onSubmit={handleSaveNote}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#0F0F13] border border-[#24242E] rounded-2xl p-5 space-y-4 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F5F5F7]">Leave a 24-hour note</h3>
              <button
                type="button"
                onClick={() => setShowNoteEditor(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#9494A3] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              maxLength={60}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Share a quick thought..."
              autoFocus
              className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
            />
            <div className="relative">
              <Music className="w-4 h-4 text-[#EC4899] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={noteMusic}
                onChange={(e) => setNoteMusic(e.target.value)}
                placeholder="Song playing (optional)"
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#18181F] border border-[#262632] text-xs text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
              />
            </div>
            <button
              type="submit"
              disabled={!noteContent.trim() || savingNote}
              className="w-full h-11 rounded-xl jovix-gradient text-white text-sm font-semibold disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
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
    </div>
  );
}
