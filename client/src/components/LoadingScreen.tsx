import React from 'react';
import { useCompany } from '../context/CompanyContext';
import { useLanguage } from '../context/LanguageContext';

function getIsDarkSplash(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.pathname.startsWith('/app')) return false;
  try {
    const saved = localStorage.getItem('openhr_admin_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return document.documentElement.classList.contains('admin-dark');
  }
}

export const LoadingScreen: React.FC = () => {
  const { companyName, isCustomCompany, initials, legalName, logoUrl } = useCompany();
  const { tr } = useLanguage();
  const isDark = getIsDarkSplash();

  return (
    <div
      className={`flex min-h-screen flex-col items-center justify-center gap-4 px-6 ${
        isDark ? 'bg-[#09090b] text-zinc-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={companyName}
          className="max-h-11 max-w-[180px] object-contain"
        />
      ) : (
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-2xl text-sm font-black tracking-wide shadow-lg ${
            isDark
              ? 'border border-zinc-800 bg-zinc-900 text-zinc-50'
              : 'bg-slate-900 text-white'
          }`}
        >
          {initials}
        </div>
      )}
      <div className="text-center">
        <p className={`text-sm font-bold ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>
          {companyName}
        </p>
        <p className={`mt-0.5 text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
          {isCustomCompany ? legalName : tr('Portal HR & Payroll', 'HR & Payroll Portal')}
        </p>
      </div>
      <div
        className={`h-1 w-40 overflow-hidden rounded-full ${
          isDark ? 'bg-zinc-800' : 'bg-slate-200'
        }`}
      >
        <div
          className={`h-full w-1/3 animate-loading-bar rounded-full ${
            isDark ? 'bg-zinc-100' : 'bg-zinc-900'
          }`}
        />
      </div>
      <p
        className={`text-[10px] font-medium uppercase tracking-[0.16em] ${
          isDark ? 'text-zinc-500' : 'text-slate-400'
        }`}
      >
        {tr('Menyiapkan portal', 'Preparing portal')}
      </p>
    </div>
  );
};
