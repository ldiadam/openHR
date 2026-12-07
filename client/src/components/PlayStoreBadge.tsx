import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=id.openhr.ess';

export const PlayStoreIcon: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M3.609 1.814L13.792 12 3.61 22.186a1.75 1.75 0 0 1-.61-1.335V3.149c0-.517.224-.998.609-1.335z"
      fill="#4285F4"
    />
    <path
      d="M17.207 8.585L13.792 12l3.415 3.415 3.854-2.189c.78-.443.78-1.563 0-2.006l-3.854-2.635z"
      fill="#FBBC04"
    />
    <path
      d="M3.609 22.186L13.792 12l3.415 3.415-11.98 6.803a1.76 1.76 0 0 1-1.618-.032z"
      fill="#EA4335"
    />
    <path
      d="M17.207 8.585L5.227 1.782a1.76 1.76 0 0 0-1.618.032L13.792 12l3.415-3.415z"
      fill="#34A853"
    />
  </svg>
);

interface PlayStoreBadgeProps {
  className?: string;
}

export const PlayStoreBadge: React.FC<PlayStoreBadgeProps> = ({ className = '' }) => {
  const { tr } = useLanguage();
  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2.5 rounded-lg border border-border bg-card px-3.5 py-2 text-left text-foreground shadow-2xs transition-colors hover:bg-accent ${className}`}
    >
      <PlayStoreIcon className="h-5 w-5 shrink-0" />
      <span className="flex flex-col leading-none">
        <span className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
          {tr('Tersedia di', 'Get it on')}
        </span>
        <span className="mt-0.5 text-xs font-semibold tracking-tight text-foreground">
          Google Play
        </span>
      </span>
    </a>
  );
};
