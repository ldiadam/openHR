import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export interface LoginBannerPreset {
  id: string; // '' for default grid, or 'preset:...'
  labelId: string;
  labelEn: string;
  isDarkSurface: boolean;
  backgroundStyle: React.CSSProperties;
}

export const LOGIN_BANNER_PRESETS: LoginBannerPreset[] = [
  {
    id: '',
    labelId: 'Grid Minimalis',
    labelEn: 'Minimal Grid',
    isDarkSurface: false,
    backgroundStyle: {},
  },
  {
    id: 'preset:teal-aurora',
    labelId: 'Teal Aurora',
    labelEn: 'Teal Aurora',
    isDarkSurface: true,
    backgroundStyle: {
      background:
        'radial-gradient(circle at 80% 20%, rgba(20, 216, 180, 0.36) 0%, transparent 48%), radial-gradient(circle at 18% 85%, rgba(14, 116, 144, 0.45) 0%, transparent 52%), linear-gradient(135deg, #071521 0%, #10293D 55%, #0D3B49 100%)',
    },
  },
  {
    id: 'preset:indigo-prism',
    labelId: 'Indigo Prism',
    labelEn: 'Indigo Prism',
    isDarkSurface: true,
    backgroundStyle: {
      background:
        'radial-gradient(circle at 75% 25%, rgba(99, 102, 241, 0.44) 0%, transparent 50%), radial-gradient(circle at 20% 80%, rgba(56, 189, 248, 0.30) 0%, transparent 50%), linear-gradient(140deg, #0B1120 0%, #172554 55%, #1E1B4B 100%)',
    },
  },
  {
    id: 'preset:emerald-canopy',
    labelId: 'Emerald Studio',
    labelEn: 'Emerald Studio',
    isDarkSurface: true,
    backgroundStyle: {
      background:
        'radial-gradient(circle at 78% 18%, rgba(52, 211, 153, 0.35) 0%, transparent 48%), radial-gradient(circle at 22% 88%, rgba(16, 185, 129, 0.25) 0%, transparent 55%), linear-gradient(145deg, #052E16 0%, #064E3B 55%, #0F172A 100%)',
    },
  },
  {
    id: 'preset:warm-studio',
    labelId: 'Warm Sunset',
    labelEn: 'Warm Sunset',
    isDarkSurface: true,
    backgroundStyle: {
      background:
        'radial-gradient(circle at 80% 22%, rgba(251, 146, 60, 0.36) 0%, transparent 48%), radial-gradient(circle at 22% 82%, rgba(244, 63, 94, 0.28) 0%, transparent 52%), linear-gradient(145deg, #1C1917 0%, #292524 52%, #431407 100%)',
    },
  },
  {
    id: 'preset:slate-arch',
    labelId: 'Slate Modern',
    labelEn: 'Slate Modern',
    isDarkSurface: true,
    backgroundStyle: {
      background:
        'radial-gradient(circle at 70% 25%, rgba(148, 163, 184, 0.24) 0%, transparent 50%), linear-gradient(145deg, #090D16 0%, #1E293B 60%, #0F172A 100%)',
    },
  },
];

export function isCustomBannerUrl(value?: string | null): boolean {
  const v = String(value || '').trim();
  return Boolean(v) && !v.startsWith('preset:');
}

export function findBannerPreset(value?: string | null): LoginBannerPreset {
  const v = String(value || '').trim();
  return LOGIN_BANNER_PRESETS.find((p) => p.id === v) || LOGIN_BANNER_PRESETS[0];
}

interface LoginCoverPanelProps {
  companyName: string;
  legalName: string;
  isCustomCompany: boolean;
  loginBannerUrl?: string | null;
}

export const LoginCoverPanel: React.FC<LoginCoverPanelProps> = ({
  companyName,
  legalName,
  isCustomCompany,
  loginBannerUrl,
}) => {
  const { tr } = useLanguage();
  const customImage = isCustomBannerUrl(loginBannerUrl);
  const preset = findBannerPreset(loginBannerUrl);
  const darkSurface = customImage || preset.isDarkSurface;

  return (
    <div
      className={`relative hidden overflow-hidden border-l border-border lg:block ${
        darkSurface ? 'bg-slate-950' : 'bg-muted'
      }`}
      style={!customImage && preset.id ? preset.backgroundStyle : undefined}
    >
      {customImage ? (
        <>
          <img
            src={loginBannerUrl!}
            alt={companyName}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/10" />
        </>
      ) : (
        <svg
          className={`absolute inset-0 h-full w-full ${
            preset.isDarkSurface ? 'text-white/[0.06]' : 'text-foreground/[0.06]'
          }`}
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <pattern id="login-cover-grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#login-cover-grid)" />
        </svg>
      )}

      <div className="relative flex h-full flex-col justify-end p-10">
        <div className="max-w-md space-y-2">
          <p
            className={`text-lg font-semibold tracking-tight ${
              darkSurface ? 'text-white drop-shadow-sm' : 'text-foreground'
            }`}
          >
            {companyName}
          </p>
          <p
            className={`text-sm ${
              darkSurface ? 'text-white/80 drop-shadow-sm' : 'text-muted-foreground'
            }`}
          >
            {isCustomCompany
              ? legalName
              : tr(
                  'Absensi, cuti, penggajian, dan administrasi karyawan dalam satu ruang kerja.',
                  'Attendance, leave, payroll, and employee administration in one workspace.'
                )}
          </p>
        </div>
      </div>
    </div>
  );
};
