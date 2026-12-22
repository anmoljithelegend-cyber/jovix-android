import React, { useState } from 'react';
import { safeMediaUrl } from '../lib/helpers';

/**
 * Custom Jovix adaptive vector icon mark:
 * Black rounded square, vibrant neon orange-to-pink-to-purple gradient border,
 * crisp white stylized "J" combined with a play triangle.
 */
export function JovixIconMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  const gradId = `jovix-grad-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 108 108"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Jovix logo"
    >
      <defs>
        <linearGradient id={gradId} x1="12" y1="12" x2="96" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF6B2B" />
          <stop offset="50%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="96" height="96" rx="26" fill="#07070A" />
      <rect x="8.5" y="8.5" width="91" height="91" rx="23.5" stroke={`url(#${gradId})`} strokeWidth="5" />
      {/* Stylized "J" stem and hook */}
      <path
        d="M58 29V61C58 72.0457 49.0457 81 38 81C32.5 81 28.5 78.6 26.2 75.5"
        stroke="#FFFFFF"
        strokeWidth="9.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Play triangle fused on the upper-right wing */}
      <path
        d="M54 31L78 44.5L54 58V31Z"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function JovixWordmark({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizeClass =
    size === 'lg' ? 'text-4xl tracking-tight' : size === 'sm' ? 'text-xl tracking-tight' : 'text-2xl tracking-tight';
  return (
    <span className={`font-extrabold jovix-gradient-text select-none whitespace-nowrap shrink-0 ${sizeClass}`}>
      Jovix
    </span>
  );
}

export function Avatar({
  src,
  username,
  size = 40,
  ring = false,
  className = '',
}: {
  src?: string | null;
  username?: string | null;
  size?: number;
  ring?: boolean;
  className?: string;
}) {
  const [errored, setErrored] = useState(false);
  const validUrl = !errored ? safeMediaUrl(src) : null;
  const initial = (username || '?').replace(/^@/, '').charAt(0).toUpperCase() || '?';

  const inner = validUrl ? (
    <img
      src={validUrl}
      alt={username || 'User avatar'}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className="w-full h-full object-cover rounded-full bg-[#18181F]"
    />
  ) : (
    <div
      className="w-full h-full rounded-full bg-[#1C1C26] text-[#F5F5F7] flex items-center justify-center font-semibold select-none"
      style={{ fontSize: Math.max(12, Math.round(size * 0.4)) }}
    >
      {initial}
    </div>
  );

  if (ring) {
    return (
      <div
        className={`jovix-ring shrink-0 ${className}`}
        style={{ width: size + 6, height: size + 6 }}
      >
        <div className="w-full h-full rounded-full bg-[#050507] p-[2px] overflow-hidden">
          {inner}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-full overflow-hidden shrink-0 border border-[#24242E] ${className}`}
      style={{ width: size, height: size }}
    >
      {inner}
    </div>
  );
}

/** Safe mention renderer using React text nodes (no raw HTML injection). */
export function MentionText({
  text,
  onMentionClick,
  className = '',
}: {
  text: string;
  onMentionClick: (username: string) => void;
  className?: string;
}) {
  const tokens = text.split(/(@[a-zA-Z0-9._]{2,30})/g);
  return (
    <span className={className}>
      {tokens.map((token, idx) => {
        if (/^@[a-zA-Z0-9._]{2,30}$/.test(token)) {
          const uname = token.slice(1);
          return (
            <button
              key={`${uname}-${idx}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMentionClick(uname);
              }}
              className="text-[#EC4899] hover:text-[#FF6B2B] font-medium transition-colors cursor-pointer"
            >
              {token}
            </button>
          );
        }
        return <React.Fragment key={idx}>{token}</React.Fragment>;
      })}
    </span>
  );
}

export function Toast({ message, tone = 'info' }: { message: string | null; tone?: 'info' | 'error' }) {
  if (!message) return null;
  return (
    <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-xl bg-[#18181F]/95 backdrop-blur-md border border-[#2E2E3A] shadow-2xl text-sm font-medium text-[#F5F5F7] max-w-[90vw] text-center animate-slide-up">
      <span className={tone === 'error' ? 'text-rose-400' : 'text-[#F5F5F7]'}>{message}</span>
    </div>
  );
}

export interface InAppBannerAlert {
  id: string;
  title: string;
  body: string;
  avatarUrl?: string | null;
  username?: string | null;
  onClick?: () => void;
}

export function InAppNotificationBanner({
  alert,
  onDismiss,
}: {
  alert: InAppBannerAlert | null;
  onDismiss: () => void;
}) {
  if (!alert) return null;
  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[150] w-[calc(100%-24px)] max-w-sm animate-slide-up pt-safe">
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          alert.onClick?.();
          onDismiss();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            alert.onClick?.();
            onDismiss();
          }
        }}
        className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[#14141D]/95 backdrop-blur-xl border border-[#EC4899]/40 shadow-2xl cursor-pointer hover:border-[#EC4899]/70 transition-colors"
      >
        <Avatar src={alert.avatarUrl} username={alert.username || alert.title} size={38} ring />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-[#F5F5F7] truncate">{alert.title}</p>
          <p className="text-xs text-[#C2C2CE] truncate">{alert.body}</p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          className="text-[11px] font-semibold text-[#9494A3] hover:text-white px-2 py-1 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
          aria-label="Dismiss notification"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  ctaLabel,
  onCta,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  ctaLabel?: string;
  onCta?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-[#24242E] rounded-2xl bg-[#0F0F13]">
      <div className="w-14 h-14 rounded-2xl bg-[#18181F] border border-[#282834] flex items-center justify-center text-[#9494A3] mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#F5F5F7] mb-1.5">{title}</h3>
      <p className="text-sm text-[#9494A3] max-w-xs leading-relaxed mb-5">{description}</p>
      {ctaLabel && onCta && (
        <button
          type="button"
          onClick={onCta}
          className="px-5 py-2.5 rounded-xl jovix-gradient text-white text-sm font-semibold hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
        >
          {ctaLabel}
        </button>
      )}
    </div>
  );
}
