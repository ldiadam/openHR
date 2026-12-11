import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Moon,
  QrCode,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { ConnectAndroidQrModal } from '../components/ConnectAndroidQrModal';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PLAY_STORE_URL, PlayStoreIcon } from '../components/PlayStoreBadge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('openhr_admin_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export const Login: React.FC = () => {
  const { loginWith2fa, verify2fa } = useAuth();
  const { t, tr } = useLanguage();
  const { companyName, isCustomCompany, initials, legalName, logoUrl } = useCompany();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    fetch('/api/public/company')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: any) => {
        if (data?.demoMode) setIsDemoMode(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('admin-dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('openhr_admin_theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (challengeToken) {
        const user = await verify2fa(challengeToken, totpCode.trim());
        navigate(user.role === 'employee' ? '/app' : '/');
      } else {
        const res = await loginWith2fa(email, password);
        if (res.requires2fa && res.challengeToken) {
          setChallengeToken(res.challengeToken);
          setTotpCode('');
        } else if (res.user) {
          navigate(res.user.role === 'employee' ? '/app' : '/');
        }
      }
    } catch (err: any) {
      setError(err.message || t.auth.loginError);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (userEmail: string, userPassword = 'Password123!') => {
    setEmail(userEmail);
    setPassword(userPassword);
    setError(null);
    setLoading(true);
    try {
      const res = await loginWith2fa(userEmail, userPassword);
      if (res.requires2fa && res.challengeToken) {
        setChallengeToken(res.challengeToken);
      } else if (res.user) {
        navigate(res.user.role === 'employee' ? '/app' : '/');
      }
    } catch (err: any) {
      setError(err.message || tr('Login gagal', 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-svh bg-background text-foreground lg:grid-cols-2">
      {/* Left Column: Brand + Form (shadcn login-02) */}
      <div className="flex flex-col gap-4 p-6 md:p-10">
        {/* Top Row: Brand & Controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={companyName}
                className="h-7 w-auto max-w-[180px] object-contain"
              />
            ) : (
              <>
                <div className="flex size-6 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground">
                  {initials}
                </div>
                <span className="text-sm font-semibold tracking-tight">{companyName}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <LanguageSwitcher compact />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? tr('Mode terang', 'Light mode') : tr('Mode gelap', 'Dark mode')}
              title={theme === 'dark' ? tr('Mode terang', 'Light mode') : tr('Mode gelap', 'Dark mode')}
              className="h-8 w-8"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Centered Login Form */}
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
              <div className="flex flex-col items-center gap-1 text-center">
                <h1 className="text-2xl font-bold tracking-tight">
                  {challengeToken
                    ? tr('Verifikasi 2FA', 'Two-factor check')
                    : tr('Masuk ke akun Anda', 'Login to your account')}
                </h1>
                {challengeToken && (
                  <p className="text-sm text-balance text-muted-foreground">
                    {tr(
                      'Masukkan kode 6 digit dari Authenticator atau kode cadangan.',
                      'Enter the 6-digit code from your Authenticator or a backup code.'
                    )}
                  </p>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid gap-4">
                {challengeToken ? (
                  <div className="grid gap-3">
                    <div className="grid gap-2">
                      <Label htmlFor="totp-code">
                        {tr('Kode Autentikasi (2FA)', '2FA Verification Code')}
                      </Label>
                      <Input
                        id="totp-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        required
                        autoFocus
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value)}
                        placeholder="123456"
                        className="h-10 text-center font-mono text-base tracking-[0.25em]"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setChallengeToken(null);
                        setTotpCode('');
                        setError(null);
                      }}
                      className="justify-start px-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{tr('Kembali ke login', 'Back to login')}</span>
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-2">
                      <Label htmlFor="email">
                        {tr(`${t.auth.email} / NIK`, `${t.auth.email} / Employee ID`)}
                      </Label>
                      <Input
                        id="email"
                        type="text"
                        autoComplete="username"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={tr('nama@perusahaan.id atau EMP001', 'name@company.com or EMP001')}
                      />
                    </div>

                    <div className="grid gap-2">
                      <div className="flex items-center">
                        <Label htmlFor="password">{t.auth.password}</Label>
                        <Link
                          to="/reset-password"
                          className="ml-auto text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                        >
                          {t.auth.forgotPassword}
                        </Link>
                      </div>
                      <Input
                        id="password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                      />
                    </div>
                  </>
                )}

                <Button type="submit" disabled={loading} className="w-full">
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{loading ? t.auth.loggingIn : t.auth.signIn}</span>
                </Button>

                {isDemoMode && !challengeToken && (
                  <div className="rounded-xl border border-border bg-muted/50 p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground">
                        {tr('Login Cepat Akun Demo', 'Quick Demo Login')}
                      </span>
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        DEMO
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { role: 'Admin / HR', name: 'Alex Morgan', email: 'admin@demo.openhr.app' },
                        { role: tr('Manajer', 'Manager'), name: 'Sarah Chen', email: 'manager@demo.openhr.app' },
                        { role: tr('Karyawan', 'Employee'), name: 'Daniel Kim', email: 'employee@demo.openhr.app' },
                        { role: tr('Keuangan', 'Finance'), name: 'Priya Nair', email: 'finance@demo.openhr.app' },
                      ].map((acc) => (
                        <Button
                          key={acc.email}
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={loading}
                          onClick={() => handleQuickLogin(acc.email, 'demo1234')}
                          className="h-auto flex-col items-start gap-0 px-2.5 py-1.5 text-left"
                        >
                          <span className="text-[11px] font-semibold leading-tight text-foreground">{acc.role}</span>
                          <span className="text-[10px] font-normal text-muted-foreground">{acc.name}</span>
                        </Button>
                      ))}
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {tr(
                        'Data demo direset otomatis setiap hari pukul 00:00 WIB.',
                        'Demo data resets automatically every day at 00:00 WIB.'
                      )}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="relative text-center text-[11px] after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                  <span className="relative z-10 bg-background px-2 text-muted-foreground">
                    {tr('Aplikasi Android', 'Android App')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setQrOpen(true)}
                    className="w-full"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>{tr('Scan QR', 'Scan QR')}</span>
                  </Button>

                  <Button variant="outline" size="sm" asChild className="w-full">
                    <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
                      <PlayStoreIcon className="h-3.5 w-3.5" />
                      <span>Google Play</span>
                    </a>
                  </Button>
                </div>

                {import.meta.env.DEV && (
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('admin@openhr.id')}
                    disabled={loading}
                    className="w-full text-center text-[11px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {tr('Login Dev', 'Dev login')} (admin@openhr.id)
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Bottom Copyright */}
        <p className="text-center text-[11px] text-muted-foreground md:text-left">
          © {new Date().getFullYear()} {isCustomCompany ? legalName : 'openHR'}
        </p>
      </div>

      {/* Right Column: Cover Panel (shadcn login-02) */}
      <div className="relative hidden overflow-hidden border-l border-border bg-muted lg:block">
        <svg
          className="absolute inset-0 h-full w-full text-foreground/[0.06]"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <pattern id="login-02-grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#login-02-grid)" />
        </svg>

        <div className="relative flex h-full flex-col justify-between p-10">
          <div className="flex justify-end">
            <span className="rounded-md border border-border bg-background/80 px-2.5 py-1 font-mono text-[11px] font-medium text-muted-foreground">
              {tr('Portal HR & Payroll', 'HR & Payroll Portal')}
            </span>
          </div>

          <div className="max-w-md space-y-2">
            <p className="text-lg font-semibold tracking-tight text-foreground">
              {companyName}
            </p>
            <p className="text-sm text-muted-foreground">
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

      <ConnectAndroidQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
};
