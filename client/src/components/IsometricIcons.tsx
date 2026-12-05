import React from 'react';

interface IsoIconProps {
  size?: number;
}

const IsoImg: React.FC<{ src: string; alt: string; size?: number }> = ({ src, alt, size = 44 }) => (
  <img
    src={`/icons/iso/${src}.webp?v=2`}
    alt={alt}
    width={size}
    height={size}
    loading="eager"
    decoding="async"
    draggable={false}
    style={{ width: size, height: size }}
    className="object-contain select-none pointer-events-none drop-shadow-[0_6px_8px_rgba(15,23,42,0.14)]"
  />
);

/** 3D Isometric Orange Stopwatch (Kehadiran / Attendance) */
export const IsoAttendanceIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="attendance" alt="Attendance" size={size} />
);

/** 3D Isometric Banking Sky-Blue Airplane (Izin Cuti / Leave) */
export const IsoLeavePlaneIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="leave" alt="Leave" size={size} />
);

/** 3D Isometric Emerald Wallet (Gaji / Payslips) */
export const IsoWalletIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="payslip" alt="Payslips" size={size} />
);

/** 3D Isometric Desk Calendar (Kalender / Schedule) */
export const IsoCalendarIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="calendar" alt="Calendar" size={size} />
);

/** 3D Isometric Amber Receipt + Gold Coin (Klaim / Reimbursement) */
export const IsoClaimReceiptIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="claim" alt="Claims" size={size} />
);

/** 3D Isometric Violet Crescent Moon & Star (Lembur / Overtime) */
export const IsoOvertimeIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="overtime" alt="Overtime" size={size} />
);

/** 3D Isometric Indigo Task Cards + Checkmark (Tugas / Tasks) */
export const IsoTasksIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="tasks" alt="Tasks" size={size} />
);

/** 3D Isometric Teal Profile Badge (Profil / Profile) */
export const IsoProfileIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="profile" alt="Profile" size={size} />
);

/** 3D Isometric Emerald Banknotes Stack (Kasbon / Salary Advance) */
export const IsoKasbonIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_kas_top" x1="12" y1="16" x2="52" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A7F3D0" />
        <stop offset="55%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="19" ry="6" fill="#10B981" fillOpacity="0.22" />
    {/* Stacked side extrusions */}
    <path d="M10 30L32 42V50L10 38V30Z" fill="#065F46" />
    <path d="M32 42L54 30V38L32 50V42Z" fill="#047857" />
    <path d="M10 34L32 46" stroke="#6EE7B7" strokeOpacity="0.5" strokeWidth="1" />
    {/* Top banknote */}
    <path d="M10 30L32 18L54 30L32 42Z" fill="url(#iso_kas_top)" />
    {/* Center paper band */}
    <path d="M25 21.8L39 21.8L45 35.5L31 35.5Z" fill="#ECFDF5" fillOpacity="0.35" />
    {/* Emblem */}
    <ellipse cx="32" cy="30" rx="6.5" ry="4.2" fill="#ECFDF5" />
    <path d="M32 27.6V32.4M30 29.5H34" stroke="#059669" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

/** 3D Isometric Cyan Stacked Coins (Petty Cash) */
export const IsoPettyCashIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="petty_cash" alt="Petty Cash" size={size} />
);

/** 3D Isometric Rose Approval Shield/Tile (Persetujuan / Approvals) */
export const IsoApprovalIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_app_top" x1="14" y1="14" x2="50" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDA4AF" />
        <stop offset="55%" stopColor="#F43F5E" />
        <stop offset="100%" stopColor="#E11D48" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#F43F5E" fillOpacity="0.22" />
    {/* Extruded 3D puck */}
    <path d="M13 31V37C13 43.6 21.5 49 32 49C42.5 49 51 43.6 51 37V31H13Z" fill="#9F1239" />
    <ellipse cx="32" cy="31" rx="19" ry="12" fill="url(#iso_app_top)" stroke="#FFE4E6" strokeOpacity="0.6" strokeWidth="1" />
    <path d="M24 31L29.5 35L40 27" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** 3D Isometric Cyan/Blue Rolling Suitcase (SPPD / Business Travel) */
export const IsoTravelIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="travel" alt="Travel" size={size} />
);

/** 3D Isometric Indigo Lifebuoy Ring (Helpdesk) */
export const IsoHelpdeskIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="helpdesk" alt="Helpdesk" size={size} />
);

/** 3D Isometric Violet Timer Block (Timesheets) */
export const IsoTimesheetIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="timesheet" alt="Timesheets" size={size} />
);

/** 3D Isometric Emerald Graduation Cap (Training) */
export const IsoTrainingIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_trn_top" x1="12" y1="16" x2="52" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#6EE7B7" />
        <stop offset="55%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#059669" fillOpacity="0.22" />
    {/* Cap crown */}
    <path d="M18 33V43C18 46.8 24.3 49.5 32 49.5C39.7 49.5 46 46.8 46 43V33H18Z" fill="#047857" />
    {/* Cap board extrusion + top */}
    <path d="M32 18L54 29L32 40L10 29L32 18Z" fill="#065F46" transform="translate(0,2.5)" />
    <path d="M32 15.5L54 26.5L32 37.5L10 26.5L32 15.5Z" fill="url(#iso_trn_top)" stroke="#A7F3D0" strokeOpacity="0.6" strokeWidth="1" />
    {/* Tassel */}
    <path d="M32 26.5L49 30V43" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="49" cy="44" r="2.3" fill="#F59E0B" />
  </svg>
);

/** 3D Isometric Amber 3D Bar Chart (Surveys) */
export const IsoSurveyIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="survey" alt="Surveys" size={size} />
);

/** 3D Isometric Pink Heart Tile (Benefits) */
export const IsoBenefitIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_ben_top" x1="14" y1="14" x2="50" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F9A8D4" />
        <stop offset="55%" stopColor="#EC4899" />
        <stop offset="100%" stopColor="#DB2777" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#EC4899" fillOpacity="0.22" />
    {/* Extruded isometric diamond cushion */}
    <path d="M11 31L32 44V50L11 37V31Z" fill="#BE185D" />
    <path d="M32 44L53 31V37L32 50V44Z" fill="#9D174D" />
    <path d="M11 31L32 18L53 31L32 44Z" fill="url(#iso_ben_top)" stroke="#FCE7F3" strokeOpacity="0.6" strokeWidth="1" />
    {/* Heart */}
    <path
      d="M32 37.5C32 37.5 23 32.5 23 27.2C23 24.8 25 23 27.4 23C29 23 30.6 23.8 32 25.3C33.4 23.8 35 23 36.6 23C39 23 41 24.8 41 27.2C41 32.5 32 37.5 32 37.5Z"
      fill="#FFFFFF"
    />
  </svg>
);

/** 3D Isometric Sky Sparkle Speech Block (Feed & Kudos) */
export const IsoFeedIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="feed" alt="Feed" size={size} />
);

/** 3D Isometric Teal Contacts Stack (Directory) */
export const IsoDirectoryIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <IsoImg src="directory" alt="Directory" size={size} />
);

/** 3D Isometric Slate Open Laptop (Assets) */
export const IsoAssetsIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_ast_scr" x1="22" y1="14" x2="48" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#93C5FD" />
        <stop offset="100%" stopColor="#3B82F6" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="20" ry="6" fill="#475569" fillOpacity="0.22" />
    {/* Screen back */}
    <path d="M27 11L49 23V39L27 27V11Z" fill="#334155" />
    <path d="M29 14L47 23.8V36.5L29 26.7V14Z" fill="url(#iso_ast_scr)" />
    {/* Base */}
    <path d="M11 36L33 48V51L11 39V36Z" fill="#475569" />
    <path d="M33 48L49 39V42L33 51V48Z" fill="#334155" />
    <path d="M11 36L27 27L49 39L33 48Z" fill="#94A3B8" />
    {/* Keyboard area */}
    <path d="M18 35.5L28 30L41 37L31 42.5Z" fill="#475569" fillOpacity="0.45" />
  </svg>
);

/** 3D Isometric Gold Trophy / Pedestal Star (Performance) */
export const IsoPerformanceIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_prf_top" x1="16" y1="16" x2="48" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="55%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#EAB308" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#EAB308" fillOpacity="0.22" />
    {/* Extruded isometric medal */}
    <path d="M13 31V37C13 43.6 21.5 49 32 49C42.5 49 51 43.6 51 37V31H13Z" fill="#A16207" />
    <ellipse cx="32" cy="31" rx="19" ry="12.5" fill="url(#iso_prf_top)" stroke="#FEF9C3" strokeWidth="1" />
    {/* Isometric star */}
    <path
      d="M32 22.5L35 27.5L42 28.2L36.8 32L38.2 37.5L32 34.8L25.8 37.5L27.2 32L22 28.2L29 27.5L32 22.5Z"
      fill="#FFFFFF"
    />
  </svg>
);
