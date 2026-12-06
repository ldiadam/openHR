import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { ConnectAndroidQrModal } from '../components/ConnectAndroidQrModal';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('openhr_admin_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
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

  const handleQuickLogin = async (userEmail: string) => {
    setEmail(userEmail);
    setPassword('Password123!');
    setError(null);
    setLoading(true);
    try {
      const res = await loginWith2fa(userEmail, 'Password123!');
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
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-muted/40 p-6 md:p-10">
      {/* Top-right controls */}
      <div className="fixed right-4 top-4 flex items-center gap-2">
        <LanguageSwitcher compact />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? tr('Mode terang', 'Light mode') : tr('Mode gelap', 'Dark mode')}
          title={theme === 'dark' ? tr('Mode terang', 'Light mode') : tr('Mode gelap', 'Dark mode')}
          className="h-8 w-8"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>

      <div className="flex w-full max-w-sm flex-col gap-6">
        {/* Brand header */}
        <div className="flex flex-col items-center gap-2 text-center">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={companyName}
              className="h-10 w-auto max-w-[220px] object-contain"
            />
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-xs font-bold tracking-wide text-primary-foreground shadow-xs">
                {initials}
              </div>
              <span className="text-base font-semibold tracking-tight text-foreground">
                {companyName}
              </span>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {isCustomCompany ? legalName : tr('Ruang Kerja HR & Payroll', 'HR & Payroll Workspace')}
          </p>
        </div>

        {/* Login card */}
        <Card className="shadow-sm">
          <CardHeader className="space-y-1 p-6 pb-4 text-center">
            <CardTitle className="text-lg font-semibold tracking-tight">
              {challengeToken
                ? tr('Verifikasi Dua Langkah', 'Two-Factor Verification')
                : tr('Masuk ke Portal HR', 'Sign in to HR Portal')}
            </CardTitle>
            <CardDescription>
              {challengeToken
                ? tr(
                    'Masukkan kode 6 digit dari aplikasi Authenticator atau kode cadangan.',
                    'Enter the 6-digit code from your Authenticator app or a backup code.'
                  )
                : tr(
                    'Gunakan email perusahaan atau NIK karyawan Anda.',
                    'Enter your company email or employee ID below.'
                  )}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 pt-2">
            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form className="grid gap-4" onSubmit={handleSubmit}>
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
                    <span>{tr('Kembali ke login', 'Back to sign in')}</span>
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid gap-2">
                    <Label htmlFor="login-email">
                      {tr(`${t.auth.email} / NIK`, `${t.auth.email} / Employee ID`)}
                    </Label>
                    <Input
                      id="login-email"
                      type="text"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={tr('nama@perusahaan.id atau EMP001', 'name@company.com or EMP001')}
                    />
                  </div>

                  <div className="grid gap-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="login-password">{t.auth.password}</Label>
                      <Link
                        to="/reset-password"
                        className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >
                        {t.auth.forgotPassword}
                      </Link>
                    </div>
                    <Input
                      id="login-password"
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
            </form>

            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-card px-2 text-muted-foreground">
                  {tr('Aplikasi Mobile', 'Mobile App')}
                </span>
              </div>
            </div>

            <div className="grid gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQrOpen(true)}
                className="w-full"
              >
                <QrCode className="h-4 w-4" />
                <span>{tr('Hubungkan App Android (QR)', 'Connect Android App (QR)')}</span>
              </Button>

              {import.meta.env.DEV && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => handleQuickLogin('admin@openhr.id')}
                  disabled={loading}
                  className="w-full"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {tr('Login Dev', 'Dev Login')} · <strong className="font-mono">admin@openhr.id</strong>
                  </span>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <p className="text-balance text-center text-[11px] leading-relaxed text-muted-foreground">
          © {new Date().getFullYear()} {isCustomCompany ? legalName : 'HR & Payroll'}.{' '}
          {tr(
            'Akses hanya untuk personel berwenang.',
            'Authorized personnel only.'
          )}
        </p>
      </div>

      <ConnectAndroidQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
};
