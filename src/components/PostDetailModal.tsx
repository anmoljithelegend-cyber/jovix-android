import React from 'react';
import { X, MessageCircle, Send, MapPin, Music } from 'lucide-react';
import { getFilterClass, safeMediaUrl, timeAgo } from '../lib/helpers';
import type { Post, StoryReshareCard } from '../types/database';
import { Avatar, MentionText } from './JovixPrimitives';

interface PostDetailModalProps {
  post: Post;
  onClose: () => void;
  onOpenComments: (postId: string, ownerId: string) => void;
  onOpenShare: (
    title: string,
    text: string,
    url?: string,
    reshareItem?: StoryReshareCard | null,
    mediaType?: 'image' | 'video'
  ) => void;
  onOpenProfile: (usernameOrId: string, byUsername?: boolean) => void;
}

export function PostDetailModal({
  post,
  onClose,
  onOpenComments,
  onOpenShare,
  onOpenProfile,
}: PostDetailModalProps) {
  const src = safeMediaUrl(post.media_url);
  return (
    <div
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#0F0F13] border border-[#24242E] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 max-h-[88vh] animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-black flex items-center justify-center aspect-square md:aspect-auto md:max-h-[82vh] overflow-hidden">
          {src && post.media_type === 'video' ? (
            <video
              src={src}
              controls
              playsInline
              autoPlay
              className={`w-full h-full object-cover ${getFilterClass(post.filter_name)}`}
            />
          ) : src ? (
            <img
              src={src}
              alt={post.caption || 'Post'}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${getFilterClass(post.filter_name)}`}
            />
          ) : null}
        </div>

        <div className="flex flex-col p-4 min-h-[200px]">
          <div className="flex items-center justify-between pb-3 border-b border-[#24242E]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile(post.user_id, false);
              }}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            >
              <Avatar src={post.profile?.avatar_url} username={post.profile?.username} size={34} />
              <div className="min-w-0 text-left">
                <p className="text-sm font-semibold text-[#F5F5F7] truncate">
                  {post.profile?.username || 'user'}
                </p>
                {post.location && (
                  <p className="text-[11px] text-[#9494A3] inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3" />
                    {post.location}
                  </p>
                )}
              </div>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#9494A3] hover:text-white cursor-pointer"
              aria-label="Close post"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 py-4 space-y-3 overflow-y-auto">
            {post.caption && (
              <p className="text-sm text-[#E4E4EC] leading-relaxed">
                <MentionText
                  text={post.caption}
                  onMentionClick={(u) => {
                    onClose();
                    onOpenProfile(u, true);
                  }}
                />
              </p>
            )}
            {post.music_name && (
              <p className="text-xs text-[#C2C2CE] inline-flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-[#EC4899]" />
                {post.music_name}
              </p>
            )}
            <p className="text-xs text-[#6E6E7F]">{timeAgo(post.created_at)}</p>
          </div>

          <div className="flex items-center gap-2 pt-3 border-t border-[#24242E]">
            <button
              type="button"
              onClick={() => onOpenComments(post.id, post.user_id)}
              className="flex-1 h-10 rounded-xl bg-[#18181F] border border-[#2C2C38] text-xs font-semibold text-[#F5F5F7] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Comments</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const isPublic = !post.profile?.is_private;
                const reshare: StoryReshareCard | null = isPublic
                  ? {
                      kind: 'post',
                      id: post.id,
                      mediaUrl: post.media_url,
                      mediaType: post.media_type,
                      creatorUsername: post.profile?.username || 'user',
                      creatorAvatarUrl: post.profile?.avatar_url,
                      caption: post.caption,
                    }
                  : null;
                onOpenShare(
                  `${post.profile?.username || 'Post'} on Jovix`,
                  post.caption || 'Check this out on Jovix',
                  post.media_url,
                  reshare,
                  post.media_type
                );
              }}
              className="flex-1 h-10 rounded-xl jovix-gradient text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Share</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
