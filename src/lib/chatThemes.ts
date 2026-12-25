import { safeMediaUrl } from './helpers';

export type ChatThemeId =
  | 'default_dark'
  | 'love'
  | 'chill'
  | 'neon_cyberpunk'
  | 'sunset'
  | 'midnight_gold'
  | 'emerald_forest'
  | 'monochrome';

export interface ChatTheme {
  id: ChatThemeId;
  name: string;
  subtitle: string;
  swatchBackground: string;
  wallpaperBackground: string;
  wallpaperPattern?: 'hearts' | 'grid' | 'stars';
  headerBackground: string;
  inputBarBackground: string;
  senderBubbleBackground: string;
  senderTextColor: string;
  receiverBubbleBackground: string;
  receiverBorderColor: string;
  receiverTextColor: string;
  accentColor: string;
  sendButtonBackground: string;
  sendButtonTextColor: string;
  borderColor: string;
  systemPillBackground: string;
  systemTextColor: string;
}

export const CHAT_THEMES: ChatTheme[] = [
  {
    id: 'default_dark',
    name: 'Default Dark',
    subtitle: 'Pitch black & classic indigo',
    swatchBackground: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 55%, #0B0B14 100%)',
    wallpaperBackground: '#050507',
    headerBackground: 'rgba(5, 5, 7, 0.90)',
    inputBarBackground: 'rgba(5, 5, 7, 0.92)',
    senderBubbleBackground: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
    senderTextColor: '#FFFFFF',
    receiverBubbleBackground: '#18181F',
    receiverBorderColor: '#24242E',
    receiverTextColor: '#F5F5F7',
    accentColor: '#818CF8',
    sendButtonBackground: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
    sendButtonTextColor: '#FFFFFF',
    borderColor: '#1D1D26',
    systemPillBackground: 'rgba(24, 24, 31, 0.85)',
    systemTextColor: '#A1A1B5',
  },
  {
    id: 'love',
    name: 'Love',
    subtitle: 'Deep rose & floating hearts',
    swatchBackground: 'linear-gradient(135deg, #FB7185 0%, #E11D48 55%, #3B0A22 100%)',
    wallpaperBackground:
      'radial-gradient(circle at 20% 15%, rgba(236,72,153,0.28), transparent 48%), radial-gradient(circle at 80% 78%, rgba(244,63,94,0.24), transparent 50%), linear-gradient(180deg, #1E0713 0%, #2C0B1B 48%, #16060F 100%)',
    wallpaperPattern: 'hearts',
    headerBackground: 'rgba(30, 7, 19, 0.86)',
    inputBarBackground: 'rgba(22, 6, 15, 0.90)',
    senderBubbleBackground: 'linear-gradient(135deg, #F43F5E 0%, #EC4899 100%)',
    senderTextColor: '#FFFFFF',
    receiverBubbleBackground: 'rgba(66, 18, 41, 0.92)',
    receiverBorderColor: 'rgba(244, 114, 182, 0.28)',
    receiverTextColor: '#FCE7F3',
    accentColor: '#FB7185',
    sendButtonBackground: 'linear-gradient(135deg, #F43F5E 0%, #EC4899 100%)',
    sendButtonTextColor: '#FFFFFF',
    borderColor: 'rgba(244, 114, 182, 0.22)',
    systemPillBackground: 'rgba(66, 18, 41, 0.72)',
    systemTextColor: '#F9A8D4',
  },
  {
    id: 'chill',
    name: 'Chill',
    subtitle: 'Ocean teal-blue calm',
    swatchBackground: 'linear-gradient(135deg, #22D3EE 0%, #0284C7 55%, #071A2A 100%)',
    wallpaperBackground:
      'radial-gradient(circle at 75% 18%, rgba(34,211,238,0.20), transparent 46%), radial-gradient(circle at 18% 82%, rgba(14,165,233,0.22), transparent 52%), linear-gradient(180deg, #061421 0%, #082032 52%, #04101A 100%)',
    headerBackground: 'rgba(6, 20, 33, 0.88)',
    inputBarBackground: 'rgba(4, 16, 26, 0.92)',
    senderBubbleBackground: 'linear-gradient(135deg, #06B6D4 0%, #0284C7 100%)',
    senderTextColor: '#FFFFFF',
    receiverBubbleBackground: 'rgba(13, 39, 59, 0.92)',
    receiverBorderColor: 'rgba(56, 189, 248, 0.25)',
    receiverTextColor: '#E0F2FE',
    accentColor: '#38BDF8',
    sendButtonBackground: 'linear-gradient(135deg, #06B6D4 0%, #0284C7 100%)',
    sendButtonTextColor: '#FFFFFF',
    borderColor: 'rgba(56, 189, 248, 0.2)',
    systemPillBackground: 'rgba(13, 39, 59, 0.75)',
    systemTextColor: '#7DD3FC',
  },
  {
    id: 'neon_cyberpunk',
    name: 'Neon Cyberpunk',
    subtitle: 'Purple-navy grid & cyan glow',
    swatchBackground: 'linear-gradient(135deg, #A855F7 0%, #06B6D4 60%, #0B0620 100%)',
    wallpaperBackground:
      'radial-gradient(circle at 15% 22%, rgba(139,92,246,0.26), transparent 44%), radial-gradient(circle at 86% 74%, rgba(6,182,212,0.24), transparent 44%), linear-gradient(180deg, #0B0620 0%, #110B2E 52%, #07091B 100%)',
    wallpaperPattern: 'grid',
    headerBackground: 'rgba(11, 6, 32, 0.88)',
    inputBarBackground: 'rgba(7, 9, 27, 0.92)',
    senderBubbleBackground: 'linear-gradient(135deg, #8B5CF6 0%, #06B6D4 100%)',
    senderTextColor: '#FFFFFF',
    receiverBubbleBackground: 'rgba(25, 20, 56, 0.92)',
    receiverBorderColor: 'rgba(139, 92, 246, 0.35)',
    receiverTextColor: '#E0E7FF',
    accentColor: '#22D3EE',
    sendButtonBackground: 'linear-gradient(135deg, #8B5CF6 0%, #06B6D4 100%)',
    sendButtonTextColor: '#FFFFFF',
    borderColor: 'rgba(139, 92, 246, 0.26)',
    systemPillBackground: 'rgba(25, 20, 56, 0.80)',
    systemTextColor: '#A5F3FC',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    subtitle: 'Amber-crimson twilight glow',
    swatchBackground: 'linear-gradient(135deg, #FB923C 0%, #EC4899 55%, #2D0F1E 100%)',
    wallpaperBackground:
      'radial-gradient(circle at 50% 10%, rgba(251,146,60,0.26), transparent 46%), radial-gradient(circle at 85% 80%, rgba(219,39,119,0.24), transparent 48%), linear-gradient(180deg, #1E0E10 0%, #2A101E 54%, #14080C 100%)',
    headerBackground: 'rgba(30, 14, 16, 0.88)',
    inputBarBackground: 'rgba(20, 8, 12, 0.92)',
    senderBubbleBackground: 'linear-gradient(135deg, #F97316 0%, #DB2777 100%)',
    senderTextColor: '#FFFFFF',
    receiverBubbleBackground: 'rgba(54, 24, 34, 0.92)',
    receiverBorderColor: 'rgba(251, 146, 60, 0.28)',
    receiverTextColor: '#FFEDD5',
    accentColor: '#FB923C',
    sendButtonBackground: 'linear-gradient(135deg, #F97316 0%, #DB2777 100%)',
    sendButtonTextColor: '#FFFFFF',
    borderColor: 'rgba(251, 146, 60, 0.22)',
    systemPillBackground: 'rgba(54, 24, 34, 0.78)',
    systemTextColor: '#FDBA74',
  },
  {
    id: 'midnight_gold',
    name: 'Midnight Gold',
    subtitle: 'Charcoal & luxury amber',
    swatchBackground: 'linear-gradient(135deg, #FBBF24 0%, #B45309 58%, #12110E 100%)',
    wallpaperBackground:
      'radial-gradient(circle at 80% 14%, rgba(245,158,11,0.16), transparent 45%), radial-gradient(circle at 14% 85%, rgba(217,119,6,0.12), transparent 50%), linear-gradient(180deg, #0D0C0A 0%, #14120E 55%, #090806 100%)',
    wallpaperPattern: 'stars',
    headerBackground: 'rgba(13, 12, 10, 0.90)',
    inputBarBackground: 'rgba(9, 8, 6, 0.94)',
    senderBubbleBackground: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
    senderTextColor: '#140F02',
    receiverBubbleBackground: 'rgba(30, 27, 21, 0.95)',
    receiverBorderColor: 'rgba(245, 158, 11, 0.28)',
    receiverTextColor: '#FEF3C7',
    accentColor: '#FBBF24',
    sendButtonBackground: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
    sendButtonTextColor: '#140F02',
    borderColor: 'rgba(245, 158, 11, 0.22)',
    systemPillBackground: 'rgba(30, 27, 21, 0.85)',
    systemTextColor: '#FCD34D',
  },
  {
    id: 'emerald_forest',
    name: 'Emerald Forest',
    subtitle: 'Deep pine & vivid emerald',
    swatchBackground: 'linear-gradient(135deg, #34D399 0%, #047857 58%, #041712 100%)',
    wallpaperBackground:
      'radial-gradient(circle at 22% 20%, rgba(16,185,129,0.20), transparent 46%), radial-gradient(circle at 82% 76%, rgba(5,150,105,0.20), transparent 50%), linear-gradient(180deg, #051612 0%, #08241C 52%, #04100D 100%)',
    headerBackground: 'rgba(5, 22, 18, 0.90)',
    inputBarBackground: 'rgba(4, 16, 13, 0.94)',
    senderBubbleBackground: 'linear-gradient(135deg, #10B981 0%, #047857 100%)',
    senderTextColor: '#FFFFFF',
    receiverBubbleBackground: 'rgba(13, 41, 33, 0.92)',
    receiverBorderColor: 'rgba(52, 211, 153, 0.26)',
    receiverTextColor: '#D1FAE5',
    accentColor: '#34D399',
    sendButtonBackground: 'linear-gradient(135deg, #10B981 0%, #047857 100%)',
    sendButtonTextColor: '#FFFFFF',
    borderColor: 'rgba(52, 211, 153, 0.20)',
    systemPillBackground: 'rgba(13, 41, 33, 0.80)',
    systemTextColor: '#6EE7B7',
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    subtitle: 'Sleek graphite & crisp silver',
    swatchBackground: 'linear-gradient(135deg, #FFFFFF 0%, #A1A1AA 52%, #18181B 100%)',
    wallpaperBackground:
      'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.07), transparent 48%), linear-gradient(180deg, #0D0D10 0%, #141418 52%, #0A0A0C 100%)',
    headerBackground: 'rgba(13, 13, 16, 0.92)',
    inputBarBackground: 'rgba(10, 10, 12, 0.95)',
    senderBubbleBackground: 'linear-gradient(135deg, #F4F4F5 0%, #D4D4D8 100%)',
    senderTextColor: '#09090B',
    receiverBubbleBackground: '#222228',
    receiverBorderColor: '#3F3F46',
    receiverTextColor: '#F4F4F5',
    accentColor: '#E4E4E7',
    sendButtonBackground: 'linear-gradient(135deg, #FFFFFF 0%, #D4D4D8 100%)',
    sendButtonTextColor: '#09090B',
    borderColor: '#27272A',
    systemPillBackground: 'rgba(34, 34, 40, 0.85)',
    systemTextColor: '#D4D4D8',
  },
];

export function getChatKey(userA: string, userB: string): string {
  return [userA, userB].sort().join('_');
}

export function getThemeById(themeId?: string | null): ChatTheme {
  const match = CHAT_THEMES.find((t) => t.id === themeId);
  return match || CHAT_THEMES[0];
}

const THEME_EVENT_PREFIX = '[[JOVIX_THEME:';
const THEME_EVENT_REGEX = /^\[\[JOVIX_THEME:([a-z_]+)\]\]\s*(.*)$/i;

export function formatThemeSystemMessage(theme: ChatTheme): string {
  return `${THEME_EVENT_PREFIX}${theme.id}]] changed the theme to ${theme.name}`;
}

export function parseThemeSystemMessage(
  content?: string | null
): { themeId: ChatThemeId; themeName: string } | null {
  if (!content) return null;
  const match = content.trim().match(THEME_EVENT_REGEX);
  if (!match) return null;
  const theme = getThemeById(match[1]);
  return {
    themeId: theme.id,
    themeName: theme.name,
  };
}

const IMAGE_URL_REGEX =
  /https?:\/\/[^\s<>"{}|\\^`[\]]+(?:\.(?:png|jpe?g|webp|gif|avif)(?:\?[^\s<>"{}|\\^`[\]]*)?)/i;

export function parseSharedImageUrl(content?: string | null): string | null {
  if (!content) return null;
  const match = content.match(IMAGE_URL_REGEX);
  if (!match) return null;
  return safeMediaUrl(match[0].replace(/[.,;)]+$/, ''));
}

const MUTED_CHATS_STORAGE_KEY = 'jovix_muted_chats_v1';

export function loadMutedChatKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(MUTED_CHATS_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function saveMutedChatKeys(keys: Set<string>): void {
  try {
    localStorage.setItem(MUTED_CHATS_STORAGE_KEY, JSON.stringify(Array.from(keys)));
  } catch {
    // Ignore storage errors
  }
}

export function saveChatThemeCache(chatKey: string, themeId: ChatThemeId): void {
  try {
    localStorage.setItem(`jovix_chat_theme_${chatKey}`, themeId);
  } catch {
    // Ignore storage errors
  }
}

export function loadChatThemeCache(chatKey: string): ChatThemeId | null {
  try {
    const raw = localStorage.getItem(`jovix_chat_theme_${chatKey}`);
    if (raw && CHAT_THEMES.some((t) => t.id === raw)) return raw as ChatThemeId;
    return null;
  } catch {
    return null;
  }
}
