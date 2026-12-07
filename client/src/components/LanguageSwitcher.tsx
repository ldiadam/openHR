import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const { lang, setLang } = useLanguage();

  return (
    <div className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5">
      <button
        type="button"
        title="Bahasa Indonesia"
        onClick={() => setLang('id')}
        className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
          lang === 'id'
            ? 'bg-background text-foreground shadow-2xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <span>🇮🇩</span>
        {!compact && <span>ID</span>}
      </button>

      <button
        type="button"
        title="English"
        onClick={() => setLang('en')}
        className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
          lang === 'en'
            ? 'bg-background text-foreground shadow-2xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <span>🇬🇧</span>
        {!compact && <span>EN</span>}
      </button>
    </div>
  );
};
