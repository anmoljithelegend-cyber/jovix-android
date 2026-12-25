export interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  is_private: boolean;
  website_url?: string | null;
  profile_song_name?: string | null;
  profile_song_url?: string | null;
  created_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  media_url: string;
  media_type: 'image' | 'video';
  caption: string | null;
  filter_name: string | null;
  music_name: string | null;
  music_url: string | null;
  mentions: string[] | null;
  location: string | null;
  created_at: string;
  profile?: Profile;
  likes_count?: number;
  comments_count?: number;
  is_liked?: boolean;
  is_saved?: boolean;
}

export interface Reel {
  id: string;
  user_id: string;
  video_url: string;
  caption: string | null;
  audio_name: string | null;
  filter_name: string | null;
  music_url: string | null;
  music_title?: string | null;
  song_name?: string | null;
  audio_url?: string | null;
  music_id?: string | null;
  mentions: string[] | null;
  created_at: string;
  profile?: Profile;
  likes_count?: number;
  comments_count?: number;
  is_liked?: boolean;
  is_saved?: boolean;
}

export interface Story {
  id: string;
  user_id: string;
  media_url: string;
  media_type: 'image' | 'video';
  filter_name: string | null;
  music_name: string | null;
  music_url: string | null;
  mentions: string[] | null;
  text_overlay: string | null;
  sticker_text: string | null;
  location: string | null;
  caption?: string | null;
  audience?: 'public' | 'close_friends' | null;
  overlays_json?: string | null;
  created_at: string;
  expires_at: string;
  profile?: Profile;
  likes_count?: number;
  comments_count?: number;
  is_liked?: boolean;
}

export interface StoryOverlayPos {
  x: number; // 0..100 percent of canvas width
  y: number; // 0..100 percent of canvas height
  scale?: number;
}

export type StoryMusicMode = 'sticker' | 'hidden' | 'vinyl_only';
export type StoryMusicStickerStyle = 'cover_card' | 'text_badge' | 'hidden' | 'vinyl_only';

export interface StoryReshareCard {
  kind: 'post' | 'reel';
  id: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  creatorUsername: string;
  creatorAvatarUrl?: string | null;
  caption?: string | null;
}

export interface StoryOverlaysLayout {
  musicMode?: StoryMusicMode;
  musicStickerStyle?: StoryMusicStickerStyle;
  musicStartSec?: number;
  musicDurationSec?: 15 | 30;
  sharedItem?: StoryReshareCard;
  text?: StoryOverlayPos & {
    color?: string;
    fontStyle?: string;
    align?: 'left' | 'center' | 'right';
    bg?: boolean;
    size?: number;
  };
  music?: StoryOverlayPos;
  location?: StoryOverlayPos;
  mention?: StoryOverlayPos;
  sticker?: StoryOverlayPos;
  placedStickers?: {
    id: string;
    kind: string;
    label: string;
    sublabel?: string;
    x: number;
    y: number;
  }[];
}

export interface StoryGroup {
  profile: Profile;
  stories: Story[];
}

export interface LikeRow {
  id: string;
  user_id: string;
  post_id: string | null;
  reel_id: string | null;
  story_id: string | null;
  created_at: string;
}

export interface CommentItem {
  id: string;
  user_id: string;
  post_id: string | null;
  reel_id: string | null;
  story_id: string | null;
  content: string;
  created_at: string;
  profile?: Profile;
}

export interface FollowRow {
  follower_id: string;
  following_id: string;
  status: 'pending' | 'accepted';
  created_at: string;
}

export interface CloseFriendRow {
  user_id: string;
  friend_id: string;
  created_at?: string;
}

export interface BlockedUserRow {
  blocker_id: string;
  blocked_id: string;
  created_at?: string;
}

export interface HighlightRow {
  id: string;
  user_id: string;
  title: string;
  cover_url: string | null;
  story_ids: string[];
  created_at: string;
}

export interface RepostRow {
  id: string;
  user_id: string;
  post_id: string | null;
  reel_id: string | null;
  created_at: string;
}

export interface MessageRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  actor_id: string;
  type: 'like' | 'comment' | 'follow' | 'follow_request';
  post_id: string | null;
  reel_id: string | null;
  is_read: boolean;
  created_at: string;
  actor?: Profile;
}

export interface SavedItemRow {
  id: string;
  user_id: string;
  post_id: string | null;
  reel_id: string | null;
  created_at: string;
}

export interface NoteRow {
  id: string;
  user_id: string;
  content: string;
  music_name: string | null;
  created_at: string;
  expires_at: string;
  profile?: Profile;
}

export type FilterPreset = 'Normal' | 'Warm' | 'Cool' | 'Vintage' | 'Neon' | 'Toxic Glitch' | 'B&W';

export type AppTab =
  | 'home'
  | 'explore'
  | 'create'
  | 'reels'
  | 'messages'
  | 'notifications'
  | 'profile'
  | 'android';
