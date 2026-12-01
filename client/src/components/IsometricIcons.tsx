import React from 'react';

interface IsoIconProps {
  size?: number;
}

/**
 * True 30-degree Isometric 3D Icons for ESS Quick Actions.
 * Consistent top-left light source: bright top face, mid-tone left face, deep right/bottom extrusion.
 */

/** 3D Isometric Orange Stopwatch (Kehadiran / Attendance) */
export const IsoAttendanceIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_att_top" x1="16" y1="16" x2="48" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDBA74" />
        <stop offset="55%" stopColor="#F97316" />
        <stop offset="100%" stopColor="#EA580C" />
      </linearGradient>
      <linearGradient id="iso_att_dial" x1="20" y1="20" x2="44" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF7ED" />
        <stop offset="100%" stopColor="#FFEDD5" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="33" cy="54" rx="18" ry="6" fill="#F97316" fillOpacity="0.2" />
    {/* Crown & side button (isometric top-right) */}
    <path d="M40 12L46 15.5L44 19L38 15.5Z" fill="#C2410C" />
    <ellipse cx="43" cy="13.5" rx="4.2" ry="2.5" transform="rotate(28 43 13.5)" fill="#FB923C" />
    <path d="M16 19L20 17L22 20.5L18 22.5Z" fill="#EA580C" />
    {/* Extruded 3D cylindrical rim */}
    <path
      d="M12 31V37C12 44.7 21 51 32 51C43 51 52 44.7 52 37V31H12Z"
      fill="#C2410C"
    />
    {/* Top isometric watch body */}
    <ellipse cx="32" cy="31" rx="20" ry="13.5" fill="url(#iso_att_top)" />
    <ellipse cx="32" cy="31" rx="19.5" ry="13" stroke="#FED7AA" strokeOpacity="0.6" strokeWidth="1" />
    {/* Isometric dial */}
    <ellipse cx="32" cy="30.8" rx="14.5" ry="9.6" fill="url(#iso_att_dial)" stroke="#FDBA74" strokeWidth="1" />
    {/* Hands projected on isometric plane */}
    <path d="M32 23.5V30.8L39 34" stroke="#EA580C" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <ellipse cx="32" cy="30.8" rx="2.4" ry="1.6" fill="#C2410C" />
    {/* Rim highlight */}
    <path d="M16 26C20 21 27 19 34 19.2" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** 3D Isometric Banking Sky-Blue Airplane (Izin Cuti / Leave) */
export const IsoLeavePlaneIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_pln_top" x1="14" y1="14" x2="50" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#BAE6FD" />
        <stop offset="55%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
      <linearGradient id="iso_pln_wing" x1="10" y1="22" x2="48" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E0F2FE" />
        <stop offset="100%" stopColor="#0EA5E9" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="17" ry="5" fill="#0EA5E9" fillOpacity="0.2" />
    {/* Left swept wing extrusion + top */}
    <path d="M11 26L33 27L28 33L11 29Z" fill="#0369A1" />
    <path d="M11 24.5L34 25.5L28.5 31L11 27Z" fill="url(#iso_pln_wing)" />
    {/* Right swept wing extrusion + top */}
    <path d="M37 32L44 49L39 49L31 35Z" fill="#0369A1" />
    <path d="M36 30.5L44 47.5L39.5 47.5L31.5 33.5Z" fill="url(#iso_pln_wing)" />
    {/* Tail fin */}
    <path d="M16 40L11 33L16 34L22 39Z" fill="#0284C7" />
    <path d="M15 39L10.5 32L15.5 33L21 38Z" fill="#7DD3FC" />
    {/* Fuselage 3D side */}
    <path d="M16 42L47 19C50 17 53 18 52 21L21 44L16 42Z" fill="#0369A1" />
    {/* Fuselage top */}
    <path d="M15 40.5L46 17.5C49 15.5 52.5 16.5 51.5 19.5L20 42.5L15 40.5Z" fill="url(#iso_pln_top)" />
    {/* Cockpit glass */}
    <path d="M43 19.5L47.5 17.5L49 19.5L44.5 21.5Z" fill="#F0F9FF" />
  </svg>
);

/** 3D Isometric Emerald Wallet (Gaji / Payslips) */
export const IsoWalletIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_wal_left" x1="12" y1="24" x2="36" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#84CC16" />
        <stop offset="100%" stopColor="#4D7C0F" />
      </linearGradient>
      <linearGradient id="iso_wal_top" x1="14" y1="16" x2="48" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#D9F99D" />
        <stop offset="100%" stopColor="#84CC16" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="19" ry="6" fill="#65A30D" fillOpacity="0.22" />
    {/* Cash sticking out top */}
    <path d="M22 22L40 13L48 17L30 26Z" fill="#ECFCCB" stroke="#84CC16" strokeWidth="1" />
    {/* Top isometric flap */}
    <path d="M12 26L34 15L52 24L30 35Z" fill="url(#iso_wal_top)" />
    {/* Left front face */}
    <path d="M12 26L30 35V51L12 42V26Z" fill="url(#iso_wal_left)" />
    {/* Right side face (deepest) */}
    <path d="M30 35L52 24V40L30 51V35Z" fill="#3F6212" />
    {/* Isometric strap clasp */}
    <path d="M37 31.5L48 26V33L37 38.5V31.5Z" fill="#A3E635" stroke="#ECFCCB" strokeWidth="1" />
    <ellipse cx="41" cy="33" rx="1.8" ry="2.4" fill="#ECFCCB" />
    {/* Top-left edge highlight */}
    <path d="M13 26.5L30 35" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** 3D Isometric Desk Calendar (Kalender / Schedule) */
export const IsoCalendarIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_cal_head" x1="14" y1="16" x2="50" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FB7185" />
        <stop offset="100%" stopColor="#E11D48" />
      </linearGradient>
      <linearGradient id="iso_cal_top" x1="14" y1="22" x2="48" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#F1F5F9" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="19" ry="6" fill="#E11D48" fillOpacity="0.18" />
    {/* Bottom-left & bottom-right 3D slab thickness */}
    <path d="M11 31L32 43V50L11 38V31Z" fill="#CBD5E1" />
    <path d="M32 43L53 31V38L32 50V43Z" fill="#94A3B8" />
    {/* Isometric paper top face */}
    <path d="M11 31L32 19L53 31L32 43Z" fill="url(#iso_cal_top)" stroke="#E2E8F0" strokeWidth="1" />
    {/* Isometric red header */}
    <path d="M11 31L32 19L40 23.6L19 35.6Z" fill="url(#iso_cal_head)" />
    {/* 3D Binding rings */}
    <path d="M21 20C21 17 24 16 25 19L23 24" stroke="#64748B" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M29 15.5C29 12.5 32 11.5 33 14.5L31 19.5" stroke="#64748B" strokeWidth="2.6" strokeLinecap="round" />
    {/* Isometric date tiles */}
    <path d="M24 34L27.5 32L31 34L27.5 36Z" fill="#CBD5E1" />
    <path d="M31 30L34.5 28L38 30L34.5 32Z" fill="#F43F5E" />
    <path d="M38 26L41.5 24L45 26L41.5 28Z" fill="#CBD5E1" />
    <path d="M30 37.5L33.5 35.5L37 37.5L33.5 39.5Z" fill="#CBD5E1" />
    <path d="M37 33.5L40.5 31.5L44 33.5L40.5 35.5Z" fill="#CBD5E1" />
  </svg>
);

/** 3D Isometric Amber Receipt (Klaim / Claims) */
export const IsoClaimReceiptIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_rec_top" x1="16" y1="14" x2="48" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="55%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#F59E0B" fillOpacity="0.22" />
    {/* 3D thickness */}
    <path d="M13 31L33 18L51 28L47 32.5L43 32L39 36.5L35 36L31 40.5L13 31Z" fill="#B45309" transform="translate(0,4.5)" />
    {/* Top isometric receipt */}
    <path d="M13 28.5L33 15.5L51 25.5L47 30L43 29.5L39 34L35 33.5L31 38L13 28.5Z" fill="url(#iso_rec_top)" />
    {/* Isometric lines */}
    <path d="M23 27L34 20L36.5 21.5L25.5 28.5Z" fill="#FFFBEB" fillOpacity="0.92" />
    <path d="M27 30.5L38 23.5L40 24.7L29 31.7Z" fill="#FFFBEB" fillOpacity="0.75" />
    <path d="M31 33.5L41 27.2L43 28.3L33 34.6Z" fill="#FFFBEB" fillOpacity="0.75" />
    {/* Floating 3D coin */}
    <ellipse cx="44" cy="41" rx="8" ry="5" fill="#92400E" />
    <ellipse cx="44" cy="38.5" rx="8" ry="5" fill="#FCD34D" stroke="#FEF3C7" strokeWidth="1" />
  </svg>
);

/** 3D Isometric Violet Briefcase (Lembur / Overtime) */
export const IsoOvertimeIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_ov_top" x1="16" y1="16" x2="48" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#DDD6FE" />
        <stop offset="100%" stopColor="#A78BFA" />
      </linearGradient>
      <linearGradient id="iso_ov_left" x1="14" y1="26" x2="34" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#8B5CF6" />
        <stop offset="100%" stopColor="#6D28D9" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="19" ry="6" fill="#8B5CF6" fillOpacity="0.22" />
    {/* Handle */}
    <path d="M25 21L33 16.5L39 20" stroke="#5B21B6" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    {/* Top face */}
    <path d="M13 26L33 15L51 25L31 36Z" fill="url(#iso_ov_top)" />
    {/* Left face */}
    <path d="M13 26L31 36V51L13 41V26Z" fill="url(#iso_ov_left)" />
    {/* Right face */}
    <path d="M31 36L51 25V40L31 51V36Z" fill="#4C1D95" />
    {/* Front-right clasp */}
    <path d="M38 33.5L44 30V35L38 38.5V33.5Z" fill="#EDE9FE" />
    {/* Edge highlight */}
    <path d="M14 26.5L31 36" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/** 3D Isometric Indigo Document Stack & Check (Tugas / Tasks) */
export const IsoTasksIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_tsk_top" x1="14" y1="14" x2="48" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#C7D2FE" />
        <stop offset="55%" stopColor="#6366F1" />
        <stop offset="100%" stopColor="#4338CA" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#6366F1" fillOpacity="0.22" />
    {/* Bottom sheet slab */}
    <path d="M12 31L32 19L51 30L31 42Z" fill="#312E81" transform="translate(0,6)" />
    <path d="M12 31L32 19L51 30L31 42Z" fill="#4F46E5" transform="translate(0,3)" />
    {/* Top clipboard sheet */}
    <path d="M12 29L32 17L51 28L31 40Z" fill="url(#iso_tsk_top)" />
    {/* Isometric text lines */}
    <path d="M22 27.5L32 21.5L34.5 23L24.5 29Z" fill="#E0E7FF" />
    <path d="M26 30.5L35 25L37.5 26.5L28.5 32Z" fill="#E0E7FF" fillOpacity="0.8" />
    {/* 3D Floating Check Badge */}
    <ellipse cx="43" cy="41.5" rx="9" ry="5.8" fill="#312E81" />
    <ellipse cx="43" cy="39" rx="9" ry="5.8" fill="#818CF8" stroke="#E0E7FF" strokeWidth="1.2" />
    <path d="M39 39L42 41.2L47.5 36.8" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** 3D Isometric Teal Profile Card (Profil / Profile) */
export const IsoProfileIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_prof_top" x1="14" y1="16" x2="50" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#99F6E4" />
        <stop offset="55%" stopColor="#14B8A6" />
        <stop offset="100%" stopColor="#0F766E" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#14B8A6" fillOpacity="0.22" />
    {/* 3D ID Card extrusion */}
    <path d="M11 32L32 19L53 31L32 44Z" fill="#115E59" transform="translate(0,5)" />
    {/* Card top face */}
    <path d="M11 30L32 17L53 29L32 42Z" fill="url(#iso_prof_top)" />
    {/* Raised isometric avatar & lines */}
    <ellipse cx="26" cy="28" rx="4.8" ry="3.2" fill="#FFFFFF" />
    <path d="M26 35C22.5 33 25 30.5 29.5 30.5C33.5 30.5 35.5 32.5 32 34.8Z" fill="#FFFFFF" fillOpacity="0.95" />
    <path d="M35 25L43 29.6L41 30.8L33 26.2Z" fill="#CCFBF1" />
    <path d="M33 28.2L40 32.2L38 33.4L31 29.4Z" fill="#CCFBF1" fillOpacity="0.8" />
  </svg>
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
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_pet_top" x1="16" y1="16" x2="48" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A5F3FC" />
        <stop offset="55%" stopColor="#06B6D4" />
        <stop offset="100%" stopColor="#0891B2" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#06B6D4" fillOpacity="0.22" />
    {/* Bottom coin */}
    <path d="M14 40V45C14 49.4 22 53 32 53C42 53 50 49.4 50 45V40H14Z" fill="#0E7490" />
    <ellipse cx="32" cy="40" rx="18" ry="8" fill="#22D3EE" />
    {/* Middle coin */}
    <path d="M14 33V38C14 42.4 22 46 32 46C42 46 50 42.4 50 38V33H14Z" fill="#0E7490" />
    <ellipse cx="32" cy="33" rx="18" ry="8" fill="#22D3EE" />
    {/* Top coin */}
    <path d="M14 26V31C14 35.4 22 39 32 39C42 39 50 35.4 50 31V26H14Z" fill="#0891B2" />
    <ellipse cx="32" cy="26" rx="18" ry="8" fill="url(#iso_pet_top)" stroke="#CFFAFE" strokeWidth="1" />
    <ellipse cx="32" cy="26" rx="12" ry="5" stroke="#ECFEFF" strokeWidth="1.4" strokeDasharray="3 2" />
    <text x="32" y="28.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="bold">Rp</text>
  </svg>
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
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_trv_top" x1="16" y1="16" x2="46" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#BAE6FD" />
        <stop offset="100%" stopColor="#38BDF8" />
      </linearGradient>
      <linearGradient id="iso_trv_left" x1="14" y1="24" x2="34" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0EA5E9" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="17" ry="5.5" fill="#0284C7" fillOpacity="0.22" />
    {/* Telescopic handle */}
    <path d="M28 19V13L36 9.5V15.5" stroke="#0369A1" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    {/* Top face */}
    <path d="M15 26L33 17L49 25L31 34Z" fill="url(#iso_trv_top)" />
    {/* Left face */}
    <path d="M15 26L31 34V51L15 43V26Z" fill="url(#iso_trv_left)" />
    {/* Right face */}
    <path d="M31 34L49 25V42L31 51V34Z" fill="#0369A1" />
    {/* Straps */}
    <path d="M20 28.5L23 30V47L20 45.5V28.5Z" fill="#BAE6FD" fillOpacity="0.55" />
    <path d="M38 30.5L41 29V46L38 47.5V30.5Z" fill="#BAE6FD" fillOpacity="0.4" />
  </svg>
);

/** 3D Isometric Indigo Lifebuoy Ring (Helpdesk) */
export const IsoHelpdeskIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_hlp_top" x1="14" y1="16" x2="50" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A5B4FC" />
        <stop offset="55%" stopColor="#6366F1" />
        <stop offset="100%" stopColor="#4338CA" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#4F46E5" fillOpacity="0.22" />
    {/* 3D ring extrusion */}
    <path d="M13 31V37C13 43.6 21.5 49 32 49C42.5 49 51 43.6 51 37V31H13Z" fill="#312E81" />
    {/* Top isometric torus */}
    <ellipse cx="32" cy="31" rx="19" ry="12.5" fill="url(#iso_hlp_top)" />
    {/* Inner hole */}
    <ellipse cx="32" cy="31" rx="7.8" ry="5" fill="#EEF2FF" stroke="#3730A3" strokeWidth="1.5" />
    {/* Stripes */}
    <path d="M32 18.5V26M32 36V43.5M13.5 31H24.2M39.8 31H50.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
  </svg>
);

/** 3D Isometric Violet Timer Block (Timesheets) */
export const IsoTimesheetIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_tms_top" x1="16" y1="16" x2="48" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#DDD6FE" />
        <stop offset="55%" stopColor="#8B5CF6" />
        <stop offset="100%" stopColor="#6D28D9" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#7C3AED" fillOpacity="0.22" />
    {/* Top button */}
    <ellipse cx="32" cy="17" rx="5.5" ry="3" fill="#5B21B6" />
    <ellipse cx="32" cy="15.5" rx="5.5" ry="3" fill="#C4B5FD" />
    {/* Cylinder extrusion */}
    <path d="M13 31V37C13 43.6 21.5 49 32 49C42.5 49 51 43.6 51 37V31H13Z" fill="#5B21B6" />
    <ellipse cx="32" cy="31" rx="19" ry="12.5" fill="url(#iso_tms_top)" />
    <ellipse cx="32" cy="31" rx="13.5" ry="8.8" fill="#F5F3FF" />
    <path d="M32 24.5V31L38.5 34" stroke="#6D28D9" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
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
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_srv_base" x1="12" y1="28" x2="52" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="55" rx="19" ry="5.5" fill="#D97706" fillOpacity="0.22" />
    {/* Isometric base */}
    <path d="M11 38L32 50L53 38V42L32 54L11 42Z" fill="#B45309" />
    <path d="M11 38L32 26L53 38L32 50Z" fill="url(#iso_srv_base)" />
    {/* Bar 1 (Left) */}
    <path d="M18 33L23 36V41L18 38Z" fill="#F59E0B" />
    <path d="M23 36L28 33V38L23 41Z" fill="#B45309" />
    <path d="M18 33L23 30L28 33L23 36Z" fill="#FEF3C7" />
    {/* Bar 2 (Tall Center) */}
    <path d="M27 21L32 24V44L27 41Z" fill="#FBBF24" />
    <path d="M32 24L37 21V41L32 44Z" fill="#D97706" />
    <path d="M27 21L32 18L37 21L32 24Z" fill="#FFFBEB" />
    {/* Bar 3 (Right) */}
    <path d="M36 28L41 31V41L36 38Z" fill="#F59E0B" />
    <path d="M41 31L46 28V38L41 41Z" fill="#B45309" />
    <path d="M36 28L41 25L46 28L41 31Z" fill="#FEF3C7" />
  </svg>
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
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_fed_top" x1="14" y1="16" x2="50" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#BAE6FD" />
        <stop offset="55%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#0EA5E9" fillOpacity="0.22" />
    {/* Extruded bubble */}
    <path d="M11 30L32 42V48L11 36V30Z" fill="#0284C7" />
    <path d="M32 42L53 30V36L32 48V42Z" fill="#0369A1" />
    {/* Pointer tail */}
    <path d="M16 41L14 49L23 43Z" fill="#0284C7" />
    {/* Top face */}
    <path d="M11 30L32 18L53 30L32 42Z" fill="url(#iso_fed_top)" />
    {/* Sparkle */}
    <path d="M32 23.5L34.2 28.2L40 30L34.2 31.8L32 36.5L29.8 31.8L24 30L29.8 28.2L32 23.5Z" fill="#FFFFFF" />
  </svg>
);

/** 3D Isometric Teal Contacts Stack (Directory) */
export const IsoDirectoryIcon: React.FC<IsoIconProps> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="iso_dir_top" x1="14" y1="16" x2="50" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#5EEAD4" />
        <stop offset="55%" stopColor="#14B8A6" />
        <stop offset="100%" stopColor="#0F766E" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="32" cy="54" rx="18" ry="5.5" fill="#0D9488" fillOpacity="0.22" />
    {/* Back card */}
    <path d="M12 31L32 19L52 30L32 42Z" fill="#115E59" transform="translate(0,6)" />
    <path d="M12 31L32 19L52 30L32 42Z" fill="#0F766E" transform="translate(0,3)" />
    {/* Front card */}
    <path d="M12 29L32 17L52 28L32 40Z" fill="url(#iso_dir_top)" />
    <ellipse cx="26" cy="27.5" rx="3.8" ry="2.6" fill="#FFFFFF" />
    <path d="M33 24.5L42 29.5L40 30.7L31 25.7Z" fill="#CCFBF1" />
    <path d="M30 27.5L38 32L36 33.2L28 28.7Z" fill="#CCFBF1" fillOpacity="0.8" />
  </svg>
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
    {/* Laptop screen lid (angled isometric upright) */}
    <path d="M27 12L49 24V39L27 27V12Z" fill="#334155" />
    <path d="M29.5 15.5L46.5 24.8V35.5L29.5 26.2V15.5Z" fill="url(#iso_ast_scr)" />
    {/* Keyboard base slab */}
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
