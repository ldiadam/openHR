import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { useCompany } from '../context/CompanyContext';

interface EssSubpageShellProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  fab?: {
    onClick: () => void;
    label: string;
  };
  children: React.ReactNode;
}

export const EssFab: React.FC<{
  onClick: () => void;
  label: string;
}> = ({ onClick, label }) => {
  const { palette } = useCompany();
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-md px-5 pointer-events-none z-30 flex justify-end">
      <button
        type="button"
        onClick={onClick}
        style={{ background: palette.gradient, color: palette.onPrimary }}
        className="pointer-events-auto h-12 px-4 rounded-full clay-fab flex items-center gap-1.5 text-xs font-bold active:scale-95 transition cursor-pointer"
        aria-label={label}
      >
        <Plus size={18} />
        <span>{label}</span>
      </button>
    </div>
  );
};

export const EssHeroActionButton: React.FC<{
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}> = ({ onClick, label, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 shadow-inner flex items-center justify-center shrink-0 cursor-pointer"
    title={label}
    aria-label={label}
  >
    {children}
  </button>
);

/**
 * Wraps shared HR/ESS pages with the unified mobile ESS hero header
 * when rendered under `/app/*`, leaving desktop admin routes unchanged.
 */
export const EssSubpageShell: React.FC<EssSubpageShellProps> = ({
  title,
  subtitle,
  backTo = '/app',
  onBack,
  rightAction,
  fab,
  children,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { palette } = useCompany();
  const isEssRoute = location.pathname.startsWith('/app/');

  if (!isEssRoute) {
    return <>{children}</>;
  }

  return (
    <div className="max-w-md mx-auto pb-20 space-y-4 ess-clay-scope">
      <div
        className="sticky top-0 z-30 px-4 pt-5 pb-5 rounded-b-[28px] clay-hero"
        style={{ background: palette.gradient, color: palette.onPrimary, viewTransitionName: 'ess-hero' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => (onBack ? onBack() : navigate(backTo, { viewTransition: true }))}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 shadow-inner flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">{title}</h2>
              {subtitle && <p className="text-[11px] opacity-80 truncate">{subtitle}</p>}
            </div>
          </div>
          {rightAction}
        </div>
      </div>

      <div className="px-4 space-y-4">{children}</div>

      {fab && <EssFab onClick={fab.onClick} label={fab.label} />}
    </div>
  );
};
