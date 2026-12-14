import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Moon,
  Sun,
  Upload,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, setStoredUser, setToken } from '../api';
import { useCompany } from '../context/CompanyContext';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { LoginCoverPanel } from '../components/LoginCoverPanel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const BRAND_COLORS = [
  '#0F766E',
  '#2563EB',
  '#4F46E5',
  '#059669',
  '#D97706',
  '#E11D48',
  '#0F172A',
];

const TIMEZONES = [
  { value: 'Asia/Jakarta', label: 'WIB (Asia/Jakarta · UTC+7)' },
  { value: 'Asia/Makassar', label: 'WITA (Asia/Makassar · UTC+8)' },
  { value: 'Asia/Jayapura', label: 'WIT (Asia/Jayapura · UTC+9)' },
  { value: 'Asia/Singapore', label: 'SGT (Asia/Singapore · UTC+8)' },
  { value: 'UTC', label: 'UTC (UTC+0)' },
];

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('openhr_admin_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export const SetupWizardPage: React.FC = () => {
  const { tr } = useLanguage();
  const { refreshCompany } = useCompany();
  const navigate = useNavigate();

  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [checking, setChecking] = useState(true);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Company
  const [companyName, setCompanyName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#0F766E');
  const [logoBase64, setLogoBase64] = useState<string | null>(null);

  // Step 2: Office & Hours
  const [branchName, setBranchName] = useState('Head Office');
  const [branchAddress, setBranchAddress] = useState('');
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [workStart, setWorkStart] = useState('08:30');
  const [workEnd, setWorkEnd] = useState('17:30');

  // Step 3: Admin Account
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('admin-dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    if (checking) return;
    document.title = `${companyName.trim() || 'openHR'} - ${tr('Pengaturan Awal', 'Initial Setup')}`;
  }, [checking, companyName, tr]);

  useEffect(() => {
    fetch('/api/public/setup/status')
      .then((r) => (r.ok ? r.json() : { needsSetup: false }))
      .then((data: any) => {
        if (!data?.needsSetup) {
          navigate('/login', { replace: true });
        } else {
          setChecking(false);
        }
      })
      .catch(() => navigate('/login', { replace: true }));
  }, [navigate]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('openhr_admin_theme', next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error(tr('Ukuran logo maksimal 2 MB.', 'Maximum logo size is 2 MB.'));
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoBase64(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (!companyName.trim()) {
        setError(tr('Nama perusahaan wajib diisi.', 'Company name is required.'));
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!branchName.trim()) {
        setError(tr('Nama kantor utama wajib diisi.', 'Main office name is required.'));
        return;
      }
      setStep(3);
    }
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!adminName.trim()) {
      setError(tr('Nama lengkap admin wajib diisi.', 'Admin full name is required.'));
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(adminEmail.trim())) {
      setError(tr('Masukkan alamat email yang valid.', 'Please enter a valid email address.'));
      return;
    }
    if (adminPassword.length < 8) {
      setError(tr('Kata sandi minimal 8 karakter.', 'Password must be at least 8 characters.'));
      return;
    }
    if (adminPassword !== confirmPassword) {
      setError(tr('Konfirmasi kata sandi tidak cocok.', 'Passwords do not match.'));
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch<any>('/public/setup/complete', {
        method: 'POST',
        body: JSON.stringify({
          company_name: companyName.trim(),
          legal_name: (legalName.trim() || companyName.trim()),
          primary_color: primaryColor,
          logo_base64: logoBase64,
          branch_name: branchName.trim(),
          branch_address: branchAddress.trim(),
          timezone,
          work_start: workStart,
          work_end: workEnd,
          admin_name: adminName.trim(),
          admin_email: adminEmail.trim().toLowerCase(),
          admin_password: adminPassword,
        }),
      });
      if (res.token && res.user) {
        setToken(res.token);
        setStoredUser(res.user);
      }
      await refreshCompany();
      toast.success(tr('Setup selesai! Selamat datang di openHR.', 'Setup complete! Welcome to openHR.'));
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message || tr('Gagal menyelesaikan setup.', 'Failed to complete setup.'));
    } finally {
      setSaving(false);
    }
  };

  if (checking) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const steps = [
    { num: 1 as const, icon: Building2, label: tr('Perusahaan', 'Company') },
    { num: 2 as const, icon: MapPin, label: tr('Kantor', 'Office') },
    { num: 3 as const, icon: UserCheck, label: tr('Admin', 'Admin') },
  ];

  return (
    <div className="grid min-h-svh bg-background text-foreground lg:grid-cols-2">
      {/* Left Column: Setup Wizard */}
      <div className="flex flex-col gap-4 p-6 md:p-10">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium">
            <img
              src={logoBase64 || '/openhr-icon.png'}
              alt="openHR"
              className="h-7 w-7 rounded-md object-contain"
            />
            <span className="text-sm font-bold tracking-tight">
              {companyName.trim() || 'openHR'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <LanguageSwitcher compact />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="h-8 w-8"
              aria-label={theme === 'dark' ? tr('Mode terang', 'Light mode') : tr('Mode gelap', 'Dark mode')}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Centered Stepper & Form */}
        <div className="flex flex-1 items-center justify-center py-4">
          <div className="w-full max-w-sm space-y-6">
            <div className="space-y-1 text-center">
              <h1 className="text-2xl font-bold tracking-tight">
                {tr('Pengaturan Awal', 'Initial Setup')}
              </h1>
              <p className="text-xs text-muted-foreground">
                {tr(
                  'Siapkan ruang kerja HR perusahaan Anda dalam 3 langkah singkat.',
                  'Set up your company HR workspace in 3 quick steps.'
                )}
              </p>
            </div>

            {/* Step Indicator */}
            <div className="grid grid-cols-3 gap-2">
              {steps.map((s) => {
                const active = step === s.num;
                const done = step > s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    disabled={s.num > step}
                    onClick={() => s.num < step && setStep(s.num)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-primary bg-primary/10 text-primary'
                        : done
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 cursor-pointer'
                          : 'border-border bg-muted/30 text-muted-foreground opacity-60'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : <s.icon className="h-3.5 w-3.5" />}
                    <span>{s.label}</span>
                  </button>
                );
              })}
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

            <form onSubmit={handleFinish} className="space-y-4">
              {step === 1 && (
                <div className="grid gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="setup-company">
                      {tr('Nama Perusahaan', 'Company Name')} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="setup-company"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder={tr('Contoh: PT Maju Bersama', 'e.g. Acme Corporation')}
                      autoFocus
                      className="h-10"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="setup-legal">
                      {tr('Nama Legal (Opsional)', 'Legal Entity Name (Optional)')}
                    </Label>
                    <Input
                      id="setup-legal"
                      value={legalName}
                      onChange={(e) => setLegalName(e.target.value)}
                      placeholder={tr('Sama dengan nama perusahaan jika kosong', 'Defaults to company name if blank')}
                      className="h-10"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label>{tr('Logo Perusahaan (Opsional)', 'Company Logo (Optional)')}</Label>
                    <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-2.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white">
                        <img
                          src={logoBase64 || '/openhr-icon.png'}
                          alt="Preview"
                          className="h-9 w-9 object-contain"
                        />
                      </div>
                      <Button asChild type="button" variant="outline" size="sm">
                        <label className="cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{tr('Pilih Logo', 'Choose Logo')}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            onChange={handleLogoSelect}
                            className="hidden"
                          />
                        </label>
                      </Button>
                      {logoBase64 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setLogoBase64(null)}
                          className="text-xs text-muted-foreground"
                        >
                          {tr('Hapus', 'Clear')}
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label>{tr('Warna Tema', 'Brand Color')}</Label>
                    <div className="flex items-center gap-2">
                      {BRAND_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setPrimaryColor(c)}
                          className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                            primaryColor === c ? 'scale-110 border-foreground' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={c}
                        />
                      ))}
                    </div>
                  </div>

                  <Button type="button" onClick={handleNext} className="h-10 w-full">
                    <span>{tr('Lanjut', 'Continue')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              )}

              {step === 2 && (
                <div className="grid gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="setup-branch">
                      {tr('Nama Kantor / Cabang Utama', 'Main Office / Branch Name')}{' '}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="setup-branch"
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      placeholder={tr('Kantor Pusat', 'Head Office')}
                      autoFocus
                      className="h-10"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="setup-addr">
                      {tr('Alamat Kantor (Opsional)', 'Office Address (Optional)')}
                    </Label>
                    <Input
                      id="setup-addr"
                      value={branchAddress}
                      onChange={(e) => setBranchAddress(e.target.value)}
                      placeholder={tr('Jl. Contoh No. 123, Kota', '123 Main Street, City')}
                      className="h-10"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label>{tr('Zona Waktu', 'Timezone')}</Label>
                    <Select value={timezone} onValueChange={setTimezone}>
                      <SelectTrigger className="h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TIMEZONES.map((tz) => (
                          <SelectItem key={tz.value} value={tz.value}>
                            {tz.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="setup-start">{tr('Jam Masuk', 'Work Start')}</Label>
                      <Input
                        id="setup-start"
                        type="time"
                        value={workStart}
                        onChange={(e) => setWorkStart(e.target.value)}
                        className="h-10"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="setup-end">{tr('Jam Pulang', 'Work End')}</Label>
                      <Input
                        id="setup-end"
                        type="time"
                        value={workEnd}
                        onChange={(e) => setWorkEnd(e.target.value)}
                        className="h-10"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setStep(1)} className="h-10">
                      <ArrowLeft className="h-4 w-4" />
                      <span>{tr('Kembali', 'Back')}</span>
                    </Button>
                    <Button type="button" onClick={handleNext} className="h-10 flex-1">
                      <span>{tr('Lanjut', 'Continue')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="grid gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="setup-name">
                      {tr('Nama Lengkap Pemilik / Admin', 'Owner / Admin Full Name')}{' '}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="setup-name"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder={tr('Nama Anda', 'Your full name')}
                      autoFocus
                      className="h-10"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="setup-email">
                      {tr('Email Login Admin', 'Admin Login Email')} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="setup-email"
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@yourcompany.com"
                      className="h-10"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="setup-pass">
                      {tr('Kata Sandi', 'Password')} <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <Input
                        id="setup-pass"
                        type={showPassword ? 'text' : 'password'}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder={tr('Minimal 8 karakter', 'At least 8 characters')}
                        className="h-10 pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground"
                        aria-label={showPassword ? tr('Sembunyikan', 'Hide') : tr('Lihat', 'Show')}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="setup-confirm">
                      {tr('Konfirmasi Kata Sandi', 'Confirm Password')}{' '}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="setup-confirm"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={tr('Ulangi kata sandi', 'Repeat password')}
                      className="h-10"
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setStep(2)} disabled={saving} className="h-10">
                      <ArrowLeft className="h-4 w-4" />
                      <span>{tr('Kembali', 'Back')}</span>
                    </Button>
                    <Button type="submit" disabled={saving} className="h-10 flex-1">
                      {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{saving ? tr('Menyimpan...', 'Finishing...') : tr('Selesaikan Setup', 'Finish Setup')}</span>
                    </Button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>

        <p className="text-center text-[11px] text-muted-foreground md:text-left">
          © {new Date().getFullYear()} {companyName.trim() || 'openHR'}
        </p>
      </div>

      {/* Right Column: Live Brand Preview */}
      <LoginCoverPanel
        companyName={companyName.trim() || 'openHR'}
        legalName={legalName.trim() || companyName.trim() || 'HR & Payroll Workspace'}
        isCustomCompany={Boolean(companyName.trim())}
        loginBannerUrl="preset:teal-aurora"
      />
    </div>
  );
};
