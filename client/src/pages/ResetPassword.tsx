import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, setToken, setStoredUser } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { LoginCoverPanel } from '../components/LoginCoverPanel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('openhr_admin_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export const ResetPassword: React.FC = () => {
  const { tr } = useLanguage();
  const { companyName, isCustomCompany, initials, legalName, documentLogoUrl, hasCustomDocumentLogo, loginBannerUrl } = useCompany();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get('token');
  const isInvite = window.location.pathname.includes('accept-invite');

  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requestSent, setRequestSent] = useState(false);
  const [inviteInfo, setInviteInfo] = useState<any>(null);
  const [resetInfo, setResetInfo] = useState<any>(null);
  const [checkingToken, setCheckingToken] = useState(!!token);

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

  useEffect(() => {
    setError(null);
    setSuccess(null);

    if (!token) {
      setCheckingToken(false);
      setInviteInfo(null);
      setResetInfo(null);
      return;
    }

    setCheckingToken(true);
    if (isInvite) {
      apiFetch<any>(`/auth/invite-info?token=${encodeURIComponent(token)}`)
        .then((data) => {
          setInviteInfo(data);
          if (!data.valid) {
            setError(
              data.message ||
                (data.isExpired
                  ? tr('Tautan aktivasi telah kedaluwarsa.', 'The activation link has expired.')
                  : tr('Tautan aktivasi tidak valid.', 'The activation link is invalid.'))
            );
          }
        })
        .catch((err) => {
          setError(err.message || tr('Gagal memverifikasi token aktivasi.', 'Failed to verify the activation token.'));
        })
        .finally(() => {
          setCheckingToken(false);
        });
    } else {
      apiFetch<any>(`/auth/reset-info?token=${encodeURIComponent(token)}`)
        .then((data) => {
          setResetInfo(data);
          if (!data.valid) {
            setError(
              data.message ||
                (data.isExpired
                  ? tr('Tautan reset kata sandi telah kedaluwarsa.', 'The password reset link has expired.')
                  : tr('Tautan reset kata sandi tidak valid.', 'The password reset link is invalid.'))
            );
          }
        })
        .catch((err) => {
          setError(err.message || tr('Gagal memverifikasi token reset.', 'Failed to verify the reset token.'));
        })
        .finally(() => {
          setCheckingToken(false);
        });
    }
  }, [isInvite, token]);

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError(tr('Kata sandi minimal 6 karakter.', 'Password must be at least 6 characters.'));
      return;
    }
    if (password !== confirmPassword) {
      setError(tr('Konfirmasi kata sandi tidak cocok.', 'Password confirmation does not match.'));
      return;
    }

    setLoading(true);
    try {
      const endpoint = isInvite ? '/auth/accept-invite' : '/auth/confirm-reset';
      const res = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ token, password, newPassword: password }),
      });
      const successMessage = res.message || tr('Kata sandi berhasil diperbarui.', 'Password updated successfully.');
      setSuccess(successMessage);
      toast.success(successMessage);

      if (res.token && res.user) {
        setToken(res.token);
        setStoredUser(res.user);
        setTimeout(() => {
          window.location.href = res.user.role === 'employee' ? '/app' : '/';
        }, 1200);
      } else {
        setTimeout(() => navigate('/login'), 1800);
      }
    } catch (err: any) {
      const errorMessage = err.message || tr('Gagal memproses kata sandi.', 'Failed to process the password.');
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError(tr('Email atau NIK wajib diisi.', 'Email or Employee ID is required.'));
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/auth/request-reset', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setRequestSent(true);
      const sentMessage =
        res.message ||
        tr(
          'Jika email terdaftar, instruksi reset kata sandi telah dikirim.',
          'If the email is registered, password reset instructions have been sent.'
        );
      setSuccess(sentMessage);
      toast.success(sentMessage);
    } catch (err: any) {
      const errorMessage = err.message || tr('Gagal meminta reset kata sandi.', 'Failed to request a password reset.');
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleTryAnother = () => {
    setRequestSent(false);
    setSuccess(null);
    setError(null);
  };

  const isInvalidResetToken = !isInvite && !!token && resetInfo && !resetInfo.valid;
  const isInvalidInviteToken = isInvite && !!token && inviteInfo && !inviteInfo.valid;

  const heading = token
    ? isInvite
      ? tr('Aktivasi akun Anda', 'Activate your account')
      : tr('Atur kata sandi baru', 'Set a new password')
    : tr('Lupa kata sandi?', 'Forgot your password?');

  const subheading = token
    ? resetInfo?.maskedEmail
      ? tr(
          `Buat kata sandi baru untuk akun ${resetInfo.maskedEmail}.`,
          `Create a new password for ${resetInfo.maskedEmail}.`
        )
      : tr(
          'Masukkan kata sandi baru untuk akun Anda.',
          'Enter a new password for your account.'
        )
    : tr(
        'Masukkan email perusahaan atau NIK untuk menerima tautan reset kata sandi.',
        'Enter your company email or employee ID to receive a password reset link.'
      );

  return (
    <div className="grid min-h-svh bg-background text-foreground lg:grid-cols-2">
      {/* Left Column: Brand + Form (identical to Login) */}
      <div className="flex flex-col gap-4 p-6 md:p-10">
        {/* Top Row: Brand & Controls */}
        <div className="flex items-center justify-between gap-2">
          <Link to="/login" className="flex items-center gap-2 font-medium">
            {documentLogoUrl ? (
              <img
                src={documentLogoUrl}
                alt={companyName}
                className={
                  hasCustomDocumentLogo
                    ? 'h-9 w-auto max-w-[220px] object-contain dark:rounded-md dark:bg-white dark:px-2 dark:py-1'
                    : 'h-7 w-auto max-w-[180px] object-contain'
                }
              />
            ) : (
              <>
                <div className="flex size-6 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground">
                  {initials}
                </div>
                <span className="text-sm font-semibold tracking-tight">{companyName}</span>
              </>
            )}
          </Link>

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

        {/* Centered Form */}
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs space-y-6">
            <div className="flex flex-col items-center gap-1 text-center">
              <h1 className="text-2xl font-bold tracking-tight">{heading}</h1>
              <p className="text-sm text-balance text-muted-foreground">{subheading}</p>
            </div>

            {checkingToken ? (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                <p className="text-xs text-muted-foreground">
                  {isInvite
                    ? tr('Memverifikasi tautan aktivasi akun...', 'Verifying the account activation link...')
                    : tr('Memverifikasi tautan reset kata sandi...', 'Verifying the password reset link...')}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-700 dark:text-emerald-400"
                  >
                    <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{success}</span>
                  </div>
                )}

                {inviteInfo && inviteInfo.valid && (
                  <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                    <div className="font-semibold text-foreground">
                      {tr(`Halo, ${inviteInfo.employeeName}!`, `Hello, ${inviteInfo.employeeName}!`)}
                    </div>
                    <div className="text-muted-foreground">
                      {tr('Akun Login:', 'Login Account:')}{' '}
                      <strong className="font-mono text-foreground">{inviteInfo.loginEmail}</strong> (NIK: {inviteInfo.nik})
                    </div>
                  </div>
                )}

                {isInvalidInviteToken ? (
                  <Button asChild className="h-10 w-full">
                    <Link to="/login">{tr('Kembali ke Login', 'Back to Login')}</Link>
                  </Button>
                ) : isInvalidResetToken ? (
                  <div className="space-y-3">
                    <Button asChild className="h-10 w-full">
                      <Link to="/reset-password">
                        <RefreshCw className="h-4 w-4" />
                        <span>{tr('Minta Tautan Reset Baru', 'Request New Reset Link')}</span>
                      </Link>
                    </Button>
                    <div className="text-center">
                      <Link
                        to="/login"
                        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{tr('Kembali ke login', 'Back to login')}</span>
                      </Link>
                    </div>
                  </div>
                ) : isInvite && !token ? (
                  <div className="space-y-4 text-xs">
                    <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200">
                      <p className="font-semibold">
                        {tr('Tautan Aktivasi Tidak Memiliki Token', 'The Activation Link Has No Token')}
                      </p>
                      <p>
                        {tr(
                          'Pastikan Anda membuka tautan lengkap dari email aktivasi (termasuk parameter ',
                          'Make sure you open the full link from the activation email (including '
                        )}
                        <code>?token=...</code>).
                      </p>
                    </div>
                    <Button asChild className="h-10 w-full">
                      <Link to="/login">{tr('Kembali ke Login', 'Back to Login')}</Link>
                    </Button>
                  </div>
                ) : token ? (
                  <form onSubmit={handleSetPassword} className="grid gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="new-password">{tr('Kata Sandi Baru', 'New Password')}</Label>
                      <div className="relative">
                        <Input
                          id="new-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoFocus
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={tr('Minimal 6 karakter', 'At least 6 characters')}
                          className="h-10 pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          aria-label={showPassword ? tr('Sembunyikan kata sandi', 'Hide password') : tr('Lihat kata sandi', 'Show password')}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="confirm-password">{tr('Konfirmasi Kata Sandi', 'Confirm Password')}</Label>
                      <div className="relative">
                        <Input
                          id="confirm-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder={tr('Ulangi kata sandi', 'Repeat the password')}
                          className="h-10 pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          aria-label={showConfirmPassword ? tr('Sembunyikan kata sandi', 'Hide password') : tr('Lihat kata sandi', 'Show password')}
                        >
                          {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>

                    <Button type="submit" disabled={loading || !!success} className="h-10 w-full">
                      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>
                        {loading
                          ? tr('Menyimpan...', 'Saving...')
                          : isInvite
                            ? tr('Simpan & Aktifkan Akun', 'Save & Activate Account')
                            : tr('Simpan Kata Sandi Baru', 'Save New Password')}
                      </span>
                    </Button>

                    <div className="text-center">
                      <Link
                        to="/login"
                        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{tr('Kembali ke login', 'Back to login')}</span>
                      </Link>
                    </div>
                  </form>
                ) : !requestSent ? (
                  <form onSubmit={handleRequestReset} className="grid gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="reset-email">{tr('Email atau NIK', 'Email or Employee ID')}</Label>
                      <Input
                        id="reset-email"
                        type="text"
                        required
                        autoFocus
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={tr('nama@perusahaan.id atau EMP001', 'name@company.com or EMP001')}
                        className="h-10"
                      />
                    </div>

                    <Button type="submit" disabled={loading} className="h-10 w-full">
                      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{loading ? tr('Mengirim...', 'Sending...') : tr('Kirim Tautan Reset', 'Send Reset Link')}</span>
                    </Button>

                    <div className="text-center">
                      <Link
                        to="/login"
                        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{tr('Kembali ke login', 'Back to login')}</span>
                      </Link>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4 text-center">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {tr(
                        'Silakan cek kotak masuk (atau folder spam) email Anda. Tautan reset berlaku selama 60 menit.',
                        'Please check your email inbox (or spam folder). The reset link is valid for 60 minutes.'
                      )}
                    </p>
                    <div className="grid gap-2">
                      <Button asChild className="h-10 w-full">
                        <Link to="/login">{tr('Kembali ke Login', 'Back to Login')}</Link>
                      </Button>
                      <Button type="button" variant="outline" onClick={handleTryAnother} className="h-10 w-full">
                        {tr('Kirim ulang atau gunakan email lain', 'Resend or try another email')}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Copyright */}
        <p className="text-center text-[11px] text-muted-foreground md:text-left">
          © {new Date().getFullYear()} {isCustomCompany ? legalName : 'openHR'}
        </p>
      </div>

      {/* Right Column: Cover Panel (identical to Login) */}
      <LoginCoverPanel
        companyName={companyName}
        legalName={legalName}
        isCustomCompany={isCustomCompany}
        loginBannerUrl={loginBannerUrl}
      />
    </div>
  );
};
