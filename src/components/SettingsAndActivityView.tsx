import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Bookmark,
  History,
  Activity,
  Bell,
  Clock,
  Lock,
  Globe,
  Star,
  Ban,
  MessageCircle,
  AtSign,
  MessageSquare,
  Share2,
  ShieldAlert,
  EyeOff,
  UserPlus,
  Heart,
  VolumeX,
  BarChart2,
  Smartphone,
  Download,
  Accessibility,
  Languages,
  Wifi,
  HelpCircle,
  LogOut,
  Search,
  Check,
  Loader2,
  Film,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatError, safeMediaUrl, shareContent, timeAgo } from '../lib/helpers';
import type { HighlightRow, Post, Profile, Reel, Story } from '../types/database';
import { Avatar, EmptyState } from './JovixPrimitives';

interface SettingsAndActivityViewProps {
  currentUserId: string;
  profile: Profile;
  allProfiles: Profile[];
  closeFriendIds: Set<string>;
  blockedByMeIds: Set<string>;
  savedPosts: Post[];
  savedReels: Reel[];
  onClose: () => void;
  onTogglePrivacy: () => Promise<void>;
  onToggleCloseFriend: (friendId: string) => Promise<void>;
  onUnblockUser: (userId: string) => Promise<void>;
  onOpenPostModal: (post: Post) => void;
  onOpenReels: () => void;
  onOpenNotifications: () => void;
  onOpenAndroidHub: () => void;
  onHighlightCreated: (hl: HighlightRow) => void;
  onSignOut: () => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

type SubScreen =
  | null
  | 'saved'
  | 'archive'
  | 'activity'
  | 'time'
  | 'close_friends'
  | 'blocked'
  | 'messages_replies'
  | 'tags_mentions'
  | 'comments'
  | 'sharing'
  | 'restricted'
  | 'hidden_words'
  | 'favorites'
  | 'muted'
  | 'like_counts'
  | 'device_permissions'
  | 'archiving'
  | 'accessibility'
  | 'language'
  | 'data_usage'
  | 'help';

interface UserPrefs {
  dailyLimit: string;
  storyReplies: string;
  allowTags: string;
  allowComments: string;
  allowStorySharing: boolean;
  allowPostResharing: boolean;
  hiddenWords: string[];
  hideLikeCounts: boolean;
  autoArchiveStories: boolean;
  saveToDevice: boolean;
  captionsEnabled: boolean;
  reducedMotion: boolean;
  language: string;
  highQualityUploads: boolean;
  dataSaver: boolean;
  blockedIds: string[];
  restrictedIds: string[];
  favoriteIds: string[];
  mutedIds: string[];
}

const DEFAULT_PREFS: UserPrefs = {
  dailyLimit: 'Off',
  storyReplies: 'Everyone',
  allowTags: 'Everyone',
  allowComments: 'Everyone',
  allowStorySharing: true,
  allowPostResharing: true,
  hiddenWords: [],
  hideLikeCounts: false,
  autoArchiveStories: true,
  saveToDevice: false,
  captionsEnabled: true,
  reducedMotion: false,
  language: 'English (US)',
  highQualityUploads: true,
  dataSaver: false,
  blockedIds: [],
  restrictedIds: [],
  favoriteIds: [],
  mutedIds: [],
};

function loadPrefs(userId: string): UserPrefs {
  try {
    const raw = localStorage.getItem(`jovix_settings_${userId}`);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function SettingsAndActivityView({
  currentUserId,
  profile,
  allProfiles,
  closeFriendIds,
  blockedByMeIds,
  savedPosts,
  savedReels,
  onClose,
  onTogglePrivacy,
  onToggleCloseFriend,
  onUnblockUser,
  onOpenPostModal,
  onOpenReels,
  onOpenNotifications,
  onOpenAndroidHub,
  onHighlightCreated,
  onSignOut,
  onToast,
}: SettingsAndActivityViewProps) {
  const [sub, setSub] = useState<SubScreen>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [prefs, setPrefs] = useState<UserPrefs>(() => loadPrefs(currentUserId));

  // Archive (expired stories) state
  const [archivedStories, setArchivedStories] = useState<Story[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [selectedArchiveIds, setSelectedArchiveIds] = useState<string[]>([]);
  const [archiveHlTitle, setArchiveHlTitle] = useState('');
  const [savingArchiveHl, setSavingArchiveHl] = useState(false);

  // Activity counts state
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityStats, setActivityStats] = useState({
    posts: 0,
    reels: 0,
    stories: 0,
    likes: 0,
    comments: 0,
  });

  // Close Friends / list search
  const [peopleSearch, setPeopleSearch] = useState('');
  const [hiddenWordInput, setHiddenWordInput] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(`jovix_settings_${currentUserId}`, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs, currentUserId]);

  useEffect(() => {
    if (sub !== 'archive') return;
    setArchiveLoading(true);
    supabase
      .from('stories')
      .select('*')
      .eq('user_id', currentUserId)
      .lt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) onToast(formatError(error), 'error');
        setArchivedStories((data || []) as Story[]);
        setArchiveLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub, currentUserId]);

  useEffect(() => {
    if (sub !== 'activity') return;
    setActivityLoading(true);
    Promise.all([
      supabase.from('posts').select('*', { count: 'exact', head: true }).eq('user_id', currentUserId),
      supabase.from('reels').select('*', { count: 'exact', head: true }).eq('user_id', currentUserId),
      supabase.from('stories').select('*', { count: 'exact', head: true }).eq('user_id', currentUserId),
      supabase.from('likes').select('*', { count: 'exact', head: true }).eq('user_id', currentUserId),
      supabase.from('comments').select('*', { count: 'exact', head: true }).eq('user_id', currentUserId),
    ])
      .then(([p, r, s, l, c]) => {
        setActivityStats({
          posts: p.count || 0,
          reels: r.count || 0,
          stories: s.count || 0,
          likes: l.count || 0,
          comments: c.count || 0,
        });
      })
      .finally(() => setActivityLoading(false));
  }, [sub, currentUserId]);

  const handleAddArchiveToHighlight = async () => {
    if (!archiveHlTitle.trim() || selectedArchiveIds.length === 0) {
      onToast('Enter a highlight title and select at least one story', 'error');
      return;
    }
    setSavingArchiveHl(true);
    try {
      const first = archivedStories.find((s) => s.id === selectedArchiveIds[0]);
      const { data, error } = await supabase
        .from('highlights')
        .insert({
          user_id: currentUserId,
          title: archiveHlTitle.trim(),
          cover_url: first?.media_url || profile.avatar_url || null,
          story_ids: selectedArchiveIds,
        })
        .select('*')
        .single();
      if (error) throw error;
      onHighlightCreated(data as HighlightRow);
      setArchiveHlTitle('');
      setSelectedArchiveIds([]);
      onToast('Added archived stories to Highlight');
    } catch (err) {
      onToast(formatError(err), 'error');
    } finally {
      setSavingArchiveHl(false);
    }
  };

  const toggleIdInPref = (
    key: 'blockedIds' | 'restrictedIds' | 'favoriteIds' | 'mutedIds',
    id: string
  ) => {
    setPrefs((prev) => {
      const exists = prev[key].includes(id);
      return {
        ...prev,
        [key]: exists ? prev[key].filter((x) => x !== id) : [...prev[key], id],
      };
    });
  };

  const handleInviteFriends = async () => {
    const url = `${window.location.origin}/@${profile.username}`;
    const ok = await shareContent('Join me on Jovix', `Follow @${profile.username} on Jovix`, url);
    onToast(ok ? 'Invite link copied' : 'Could not copy link', ok ? 'info' : 'error');
  };

  const filteredPeople = allProfiles.filter((p) => {
    const q = peopleSearch.trim().toLowerCase();
    if (!q) return true;
    return p.username.toLowerCase().includes(q) || (p.full_name || '').toLowerCase().includes(q);
  });

  const sections: {
    heading: string;
    rows: {
      id: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      iconClass?: string;
      value?: string;
      toggle?: boolean;
      checked?: boolean;
      onClick: () => void;
    }[];
  }[] = [
    {
      heading: 'How you use Jovix',
      rows: [
        {
          id: 'saved',
          label: 'Saved',
          icon: Bookmark,
          value: String(savedPosts.length + savedReels.length),
          onClick: () => setSub('saved'),
        },
        { id: 'archive', label: 'Archive', icon: History, onClick: () => setSub('archive') },
        { id: 'activity', label: 'Your activity', icon: Activity, onClick: () => setSub('activity') },
        {
          id: 'notifications',
          label: 'Notifications',
          icon: Bell,
          onClick: () => {
            onClose();
            onOpenNotifications();
          },
        },
        {
          id: 'time',
          label: 'Time management',
          icon: Clock,
          value: prefs.dailyLimit,
          onClick: () => setSub('time'),
        },
      ],
    },
    {
      heading: 'Who can see your content',
      rows: [
        {
          id: 'privacy',
          label: 'Profile privacy',
          icon: profile.is_private ? Lock : Globe,
          value: profile.is_private ? 'Private' : 'Public',
          toggle: true,
          checked: profile.is_private,
          onClick: () => {
            onTogglePrivacy();
          },
        },
        {
          id: 'close_friends',
          label: 'Close Friends',
          icon: Star,
          iconClass: 'text-[#22C55E]',
          value: String(closeFriendIds.size),
          onClick: () => {
            setPeopleSearch('');
            setSub('close_friends');
          },
        },
        {
          id: 'blocked',
          label: 'Blocked',
          icon: Ban,
          value: String(blockedByMeIds.size),
          onClick: () => {
            setPeopleSearch('');
            setSub('blocked');
          },
        },
      ],
    },
    {
      heading: 'How others can interact with you',
      rows: [
        {
          id: 'messages_replies',
          label: 'Messages and story replies',
          icon: MessageCircle,
          onClick: () => setSub('messages_replies'),
        },
        {
          id: 'tags_mentions',
          label: 'Tags and mentions',
          icon: AtSign,
          onClick: () => setSub('tags_mentions'),
        },
        { id: 'comments', label: 'Comments', icon: MessageSquare, onClick: () => setSub('comments') },
        { id: 'sharing', label: 'Sharing', icon: Share2, onClick: () => setSub('sharing') },
        {
          id: 'restricted',
          label: 'Restricted',
          icon: ShieldAlert,
          value: String(prefs.restrictedIds.length),
          onClick: () => {
            setPeopleSearch('');
            setSub('restricted');
          },
        },
        {
          id: 'hidden_words',
          label: 'Hidden Words',
          icon: EyeOff,
          value: prefs.hiddenWords.length > 0 ? String(prefs.hiddenWords.length) : undefined,
          onClick: () => setSub('hidden_words'),
        },
        {
          id: 'invite',
          label: 'Follow and invite friends',
          icon: UserPlus,
          onClick: handleInviteFriends,
        },
      ],
    },
    {
      heading: 'What you see',
      rows: [
        {
          id: 'favorites',
          label: 'Favorites',
          icon: Heart,
          value: String(prefs.favoriteIds.length),
          onClick: () => {
            setPeopleSearch('');
            setSub('favorites');
          },
        },
        {
          id: 'muted',
          label: 'Muted',
          icon: VolumeX,
          value: String(prefs.mutedIds.length),
          onClick: () => {
            setPeopleSearch('');
            setSub('muted');
          },
        },
        {
          id: 'like_counts',
          label: 'Like and share counts',
          icon: BarChart2,
          value: prefs.hideLikeCounts ? 'Hidden' : 'Shown',
          onClick: () => setSub('like_counts'),
        },
      ],
    },
    {
      heading: 'Your app and media',
      rows: [
        {
          id: 'device_permissions',
          label: 'Device permissions',
          icon: Smartphone,
          onClick: () => setSub('device_permissions'),
        },
        {
          id: 'archiving',
          label: 'Archiving and downloading',
          icon: Download,
          onClick: () => setSub('archiving'),
        },
        {
          id: 'accessibility',
          label: 'Accessibility',
          icon: Accessibility,
          onClick: () => setSub('accessibility'),
        },
        {
          id: 'language',
          label: 'Language and translations',
          icon: Languages,
          value: prefs.language,
          onClick: () => setSub('language'),
        },
        {
          id: 'data_usage',
          label: 'Data usage and media quality',
          icon: Wifi,
          onClick: () => setSub('data_usage'),
        },
      ],
    },
    {
      heading: 'More info and support',
      rows: [
        { id: 'help', label: 'Help', icon: HelpCircle, onClick: () => setSub('help') },
        {
          id: 'android_hub',
          label: 'Android Kotlin Project',
          icon: Smartphone,
          iconClass: 'text-[#EC4899]',
          onClick: () => {
            onClose();
            onOpenAndroidHub();
          },
        },
      ],
    },
  ];

  const q = searchQuery.trim().toLowerCase();
  const visibleSections = sections
    .map((sec) => ({
      ...sec,
      rows: sec.rows.filter((r) => !q || r.label.toLowerCase().includes(q)),
    }))
    .filter((sec) => sec.rows.length > 0);

  const subTitleMap: Record<Exclude<SubScreen, null>, string> = {
    saved: 'Saved',
    archive: 'Story Archive',
    activity: 'Your activity',
    time: 'Time management',
    close_friends: 'Close Friends',
    blocked: 'Blocked accounts',
    messages_replies: 'Messages and story replies',
    tags_mentions: 'Tags and mentions',
    comments: 'Comments',
    sharing: 'Sharing',
    restricted: 'Restricted accounts',
    hidden_words: 'Hidden Words',
    favorites: 'Favorites',
    muted: 'Muted accounts',
    like_counts: 'Like and share counts',
    device_permissions: 'Device permissions',
    archiving: 'Archiving and downloading',
    accessibility: 'Accessibility',
    language: 'Language and translations',
    data_usage: 'Data usage and media quality',
    help: 'Help',
  };

  const renderChoiceGroup = (
    options: string[],
    selected: string,
    onPick: (val: string) => void
  ) => (
    <div className="divide-y divide-[#1D1D26] bg-[#0F0F13] border border-[#24242E] rounded-2xl overflow-hidden">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onPick(opt)}
          className="w-full px-4 py-3.5 flex items-center justify-between text-sm text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer"
        >
          <span>{opt}</span>
          <span
            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
              selected === opt ? 'border-[#EC4899] bg-[#EC4899]' : 'border-[#4A4A5E]'
            }`}
          >
            {selected === opt && <Check className="w-3 h-3 text-white stroke-[3]" />}
          </span>
        </button>
      ))}
    </div>
  );

  const renderToggleRow = (title: string, desc: string, checked: boolean, onToggle: () => void) => (
    <button
      type="button"
      onClick={onToggle}
      className="w-full px-4 py-3.5 flex items-center justify-between gap-4 bg-[#0F0F13] border border-[#24242E] rounded-2xl cursor-pointer text-left"
    >
      <div>
        <p className="text-sm font-medium text-[#F5F5F7]">{title}</p>
        <p className="text-xs text-[#9494A3] mt-0.5">{desc}</p>
      </div>
      <span
        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? 'bg-[#EC4899]' : 'bg-[#2C2C38]'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );

  const renderPeopleSelector = (
    selectedIds: Set<string> | string[],
    onToggle: (id: string) => void,
    accentHex: string,
    emptyText: string
  ) => {
    const has = (id: string) =>
      selectedIds instanceof Set ? selectedIds.has(id) : selectedIds.includes(id);
    return (
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7A7A8C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={peopleSearch}
            onChange={(e) => setPeopleSearch(e.target.value)}
            placeholder="Search profiles..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#18181F] border border-[#2A2A38] text-sm text-white focus:outline-none focus:border-[#EC4899]"
          />
        </div>
        {filteredPeople.length === 0 ? (
          <p className="text-xs text-[#9494A3] text-center py-8">{emptyText}</p>
        ) : (
          <div className="space-y-1.5">
            {filteredPeople.map((p) => {
              const selected = has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onToggle(p.id)}
                  className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-[#18181F] cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 text-left">
                    <Avatar src={p.avatar_url} username={p.username} size={40} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{p.username}</p>
                      {p.full_name && <p className="text-xs text-[#9494A3] truncate">{p.full_name}</p>}
                    </div>
                  </div>
                  <span
                    style={selected ? { backgroundColor: accentHex, borderColor: accentHex } : undefined}
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      selected ? 'text-white' : 'border-[#4A4A5E]'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[108] bg-[#050507] flex flex-col">
      {/* Header */}
      <div className="h-14 px-3 border-b border-[#1D1D26] bg-[#050507]/95 backdrop-blur-md flex items-center gap-2 shrink-0 pt-safe">
        <button
          type="button"
          onClick={() => (sub ? setSub(null) : onClose())}
          className="w-10 h-10 rounded-full flex items-center justify-center text-[#F5F5F7] hover:bg-[#18181F] cursor-pointer"
          aria-label="Back"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h2 className="text-base font-bold text-[#F5F5F7] truncate">
          {sub ? subTitleMap[sub] : 'Settings and activity'}
        </h2>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto pb-20">
        <div className="max-w-xl mx-auto px-4 py-4 space-y-5">
          {!sub && (
            <>
              {/* Search bar */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#7A7A8C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search settings"
                  className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-white placeholder:text-[#7A7A8C] focus:outline-none focus:border-[#EC4899]"
                />
              </div>

              {visibleSections.map((section) => (
                <section key={section.heading} className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-[#9494A3] px-1">
                    {section.heading}
                  </h3>
                  <div className="rounded-2xl bg-[#0F0F13] border border-[#1E1E28] divide-y divide-[#1A1A23] overflow-hidden">
                    {section.rows.map((row) => {
                      const Icon = row.icon;
                      return (
                        <button
                          key={row.id}
                          type="button"
                          onClick={row.onClick}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#18181F] transition-colors cursor-pointer text-left"
                        >
                          <span className="flex items-center gap-3.5 min-w-0">
                            <Icon className={`w-5 h-5 shrink-0 ${row.iconClass || 'text-[#E4E4EC]'}`} />
                            <span className="text-sm font-medium text-[#F5F5F7] truncate">
                              {row.label}
                            </span>
                          </span>
                          <span className="flex items-center gap-2 shrink-0">
                            {row.toggle ? (
                              <span
                                className={`w-10 h-5 rounded-full p-0.5 transition-colors ${
                                  row.checked ? 'bg-[#EC4899]' : 'bg-[#2C2C38]'
                                }`}
                              >
                                <span
                                  className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                                    row.checked ? 'translate-x-5' : 'translate-x-0'
                                  }`}
                                />
                              </span>
                            ) : (
                              <>
                                {row.value && (
                                  <span className="text-xs text-[#9494A3]">{row.value}</span>
                                )}
                                <ChevronRight className="w-4 h-4 text-[#6E6E7F]" />
                              </>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}

              {/* Red Log out button at the bottom */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="w-full h-12 rounded-2xl bg-[#181014] hover:bg-rose-500/15 border border-rose-500/30 text-rose-400 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log out</span>
                </button>
              </div>
            </>
          )}

          {/* SUB: Saved */}
          {sub === 'saved' && (
            savedPosts.length === 0 && savedReels.length === 0 ? (
              <EmptyState
                icon={<Bookmark className="w-6 h-6" />}
                title="Nothing saved yet"
                description="Posts and reels you bookmark will appear here."
              />
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {savedPosts.map((p) => {
                  const src = safeMediaUrl(p.media_url);
                  return (
                    <button
                      key={`sv-p-${p.id}`}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPostModal(p);
                      }}
                      className="aspect-square bg-[#18181F] rounded-lg overflow-hidden cursor-pointer"
                    >
                      {src && <img src={src} alt={p.caption || 'Saved'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />}
                    </button>
                  );
                })}
                {savedReels.map((r) => {
                  const src = safeMediaUrl(r.video_url);
                  return (
                    <button
                      key={`sv-r-${r.id}`}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenReels();
                      }}
                      className="relative aspect-square bg-[#18181F] rounded-lg overflow-hidden cursor-pointer"
                    >
                      {src && <video src={src} muted playsInline className="w-full h-full object-cover" />}
                      <Film className="absolute top-2 right-2 w-4 h-4 text-white" />
                    </button>
                  );
                })}
              </div>
            )
          )}

          {/* SUB: Archive (expired stories -> add to Highlights) */}
          {sub === 'archive' && (
            archiveLoading ? (
              <div className="py-16 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#EC4899]" />
              </div>
            ) : archivedStories.length === 0 ? (
              <EmptyState
                icon={<History className="w-6 h-6" />}
                title="No archived stories"
                description="Stories that expire after 24 hours automatically appear here so you can add them to Highlights."
              />
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#9494A3]">
                  Select expired stories below to save them into a Story Highlight.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {archivedStories.map((s) => {
                    const checked = selectedArchiveIds.includes(s.id);
                    const src = safeMediaUrl(s.media_url);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          setSelectedArchiveIds((prev) =>
                            checked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                          )
                        }
                        className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 cursor-pointer ${
                          checked ? 'border-[#EC4899]' : 'border-transparent'
                        }`}
                      >
                        {src && (
                          <img src={src} alt="Archived story" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        )}
                        <span className="absolute bottom-1.5 left-1.5 text-[10px] font-semibold bg-black/65 text-white px-1.5 py-0.5 rounded-md">
                          {timeAgo(s.created_at)}
                        </span>
                        <span
                          className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center ${
                            checked ? 'bg-[#EC4899] text-white' : 'bg-black/55 border border-white/50'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedArchiveIds.length > 0 && (
                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="text"
                      value={archiveHlTitle}
                      onChange={(e) => setArchiveHlTitle(e.target.value)}
                      placeholder="Highlight title..."
                      className="flex-1 h-10 px-3 rounded-xl bg-[#18181F] border border-[#2C2C38] text-sm text-white focus:outline-none focus:border-[#EC4899]"
                    />
                    <button
                      type="button"
                      disabled={savingArchiveHl}
                      onClick={handleAddArchiveToHighlight}
                      className="h-10 px-4 rounded-xl jovix-gradient text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {savingArchiveHl ? 'Saving...' : 'Add to Highlights'}
                    </button>
                  </div>
                )}
              </div>
            )
          )}

          {/* SUB: Your activity */}
          {sub === 'activity' && (
            activityLoading ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#EC4899]" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Posts shared', value: activityStats.posts },
                  { label: 'Reels published', value: activityStats.reels },
                  { label: 'Total stories', value: activityStats.stories },
                  { label: 'Likes given', value: activityStats.likes },
                  { label: 'Comments written', value: activityStats.comments },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-4 rounded-2xl bg-[#0F0F13] border border-[#24242E]"
                  >
                    <p className="text-2xl font-extrabold text-white tabular-nums">{stat.value}</p>
                    <p className="text-xs text-[#9494A3] mt-1">{stat.label}</p>
                  </div>
                ))}
              </div>
            )
          )}

          {sub === 'time' && renderChoiceGroup(
            ['Off', '15 minutes / day', '30 minutes / day', '1 hour / day', '2 hours / day'],
            prefs.dailyLimit,
            (val) => setPrefs((p) => ({ ...p, dailyLimit: val }))
          )}

          {sub === 'close_friends' && renderPeopleSelector(
            closeFriendIds,
            (id) => {
              onToggleCloseFriend(id);
            },
            '#22C55E',
            'No other profiles available yet.'
          )}

          {sub === 'blocked' && (
            <div className="space-y-3">
              {blockedByMeIds.size === 0 ? (
                <EmptyState
                  icon={<Ban className="w-6 h-6" />}
                  title="No blocked accounts"
                  description="Accounts you block will appear here. You can unblock them anytime."
                />
              ) : (
                Array.from(blockedByMeIds).map((uid) => {
                  const target = allProfiles.find((p) => p.id === uid);
                  return (
                    <div
                      key={uid}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#0F0F13] border border-[#1F1F29]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          src={target?.avatar_url}
                          username={target?.username || 'user'}
                          size={42}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F5F5F7] truncate">
                            @{target?.username || uid.slice(0, 8)}
                          </p>
                          {target?.full_name && (
                            <p className="text-xs text-[#9494A3] truncate">{target.full_name}</p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUnblockUser(uid)}
                        className="px-4 h-9 rounded-xl bg-[#1F1F29] hover:bg-[#2A2A38] border border-[#343442] text-xs font-semibold text-[#F5F5F7] cursor-pointer shrink-0"
                      >
                        Unblock
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {sub === 'restricted' && renderPeopleSelector(
            prefs.restrictedIds,
            (id) => toggleIdInPref('restrictedIds', id),
            '#F59E0B',
            'No restricted accounts.'
          )}

          {sub === 'favorites' && renderPeopleSelector(
            prefs.favoriteIds,
            (id) => toggleIdInPref('favoriteIds', id),
            '#EC4899',
            'No favorite accounts yet.'
          )}

          {sub === 'muted' && renderPeopleSelector(
            prefs.mutedIds,
            (id) => toggleIdInPref('mutedIds', id),
            '#8B5CF6',
            'No muted accounts.'
          )}

          {sub === 'messages_replies' && renderChoiceGroup(
            ['Everyone', 'People you follow', 'Close Friends only', 'Off'],
            prefs.storyReplies,
            (val) => setPrefs((p) => ({ ...p, storyReplies: val }))
          )}

          {sub === 'tags_mentions' && renderChoiceGroup(
            ['Everyone', 'People you follow', 'No one'],
            prefs.allowTags,
            (val) => setPrefs((p) => ({ ...p, allowTags: val }))
          )}

          {sub === 'comments' && renderChoiceGroup(
            ['Everyone', 'People you follow', 'Your followers', 'Off'],
            prefs.allowComments,
            (val) => setPrefs((p) => ({ ...p, allowComments: val }))
          )}

          {sub === 'sharing' && (
            <div className="space-y-3">
              {renderToggleRow(
                'Allow sharing to stories',
                'Let others share your public posts to their story.',
                prefs.allowStorySharing,
                () => setPrefs((p) => ({ ...p, allowStorySharing: !p.allowStorySharing }))
              )}
              {renderToggleRow(
                'Allow post resharing',
                'Let people repost your posts and reels.',
                prefs.allowPostResharing,
                () => setPrefs((p) => ({ ...p, allowPostResharing: !p.allowPostResharing }))
              )}
            </div>
          )}

          {sub === 'hidden_words' && (
            <div className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const w = hiddenWordInput.trim().toLowerCase();
                  if (!w || prefs.hiddenWords.includes(w)) return;
                  setPrefs((p) => ({ ...p, hiddenWords: [...p.hiddenWords, w] }));
                  setHiddenWordInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={hiddenWordInput}
                  onChange={(e) => setHiddenWordInput(e.target.value)}
                  placeholder="Add word or phrase..."
                  className="flex-1 h-10 px-3 rounded-xl bg-[#18181F] border border-[#2C2C38] text-sm text-white focus:outline-none focus:border-[#EC4899]"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl jovix-gradient text-white text-xs font-bold cursor-pointer"
                >
                  Add
                </button>
              </form>
              {prefs.hiddenWords.length === 0 ? (
                <p className="text-xs text-[#9494A3] text-center py-6">No hidden words added yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {prefs.hiddenWords.map((w) => (
                    <span
                      key={w}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#18181F] border border-[#2C2C38] text-xs text-white"
                    >
                      {w}
                      <button
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({
                            ...p,
                            hiddenWords: p.hiddenWords.filter((x) => x !== w),
                          }))
                        }
                        className="text-[#9494A3] hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {sub === 'like_counts' && renderToggleRow(
            'Hide like and share counts',
            'You will not see the total number of likes and shares on posts from other accounts.',
            prefs.hideLikeCounts,
            () => setPrefs((p) => ({ ...p, hideLikeCounts: !p.hideLikeCounts }))
          )}

          {sub === 'device_permissions' && (
            <div className="space-y-2.5">
              {[
                { name: 'Camera & Photos', status: 'Managed by browser / OS' },
                { name: 'Microphone', status: 'Managed by browser / OS' },
                {
                  name: 'Notifications',
                  status: typeof Notification !== 'undefined' ? Notification.permission : 'Unavailable',
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="p-4 rounded-2xl bg-[#0F0F13] border border-[#24242E] flex items-center justify-between"
                >
                  <span className="text-sm font-medium text-white">{item.name}</span>
                  <span className="text-xs text-[#9494A3] capitalize">{item.status}</span>
                </div>
              ))}
            </div>
          )}

          {sub === 'archiving' && (
            <div className="space-y-3">
              {renderToggleRow(
                'Save story to archive',
                'Automatically keep expired stories in your private archive.',
                prefs.autoArchiveStories,
                () => setPrefs((p) => ({ ...p, autoArchiveStories: !p.autoArchiveStories }))
              )}
              {renderToggleRow(
                'Save original photos to device',
                'Prompt downloads for published photos and videos.',
                prefs.saveToDevice,
                () => setPrefs((p) => ({ ...p, saveToDevice: !p.saveToDevice }))
              )}
            </div>
          )}

          {sub === 'accessibility' && (
            <div className="space-y-3">
              {renderToggleRow(
                'Captions',
                'Prefer captions when available on video reels and stories.',
                prefs.captionsEnabled,
                () => setPrefs((p) => ({ ...p, captionsEnabled: !p.captionsEnabled }))
              )}
              {renderToggleRow(
                'Reduced motion',
                'Minimize transitions and decorative animations.',
                prefs.reducedMotion,
                () => setPrefs((p) => ({ ...p, reducedMotion: !p.reducedMotion }))
              )}
            </div>
          )}

          {sub === 'language' && renderChoiceGroup(
            ['English (US)', 'English (UK)', 'Hindi', 'Spanish', 'French', 'Japanese', 'Portuguese'],
            prefs.language,
            (val) => setPrefs((p) => ({ ...p, language: val }))
          )}

          {sub === 'data_usage' && (
            <div className="space-y-3">
              {renderToggleRow(
                'Upload at highest quality',
                'Always upload full-resolution photos and videos over Wi-Fi or mobile data.',
                prefs.highQualityUploads,
                () => setPrefs((p) => ({ ...p, highQualityUploads: !p.highQualityUploads }))
              )}
              {renderToggleRow(
                'Data Saver',
                'Use less data by delaying high-resolution video preloads.',
                prefs.dataSaver,
                () => setPrefs((p) => ({ ...p, dataSaver: !p.dataSaver }))
              )}
            </div>
          )}

          {sub === 'help' && (
            <div className="p-5 rounded-2xl bg-[#0F0F13] border border-[#24242E] space-y-2.5 text-sm text-[#C2C2CE]">
              <p className="font-bold text-white">Jovix Help Center</p>
              <p className="text-xs leading-relaxed">
                All posts, reels, stories, highlights, close friends, messages, and profile settings sync directly with your Supabase project.
              </p>
              <p className="text-xs leading-relaxed">
                Use Story Archive to recover expired stories and group them into Highlights. Use Profile privacy to switch between public and private accounts at any time.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
