import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Loader2, ShieldCheck, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/ui/date-picker';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type FormState = Record<string, string>;
const EMPTY_FORM: FormState = {
  full_name: '',
  nationality: 'Indonesia',
  ktp_number: '',
  passport_number: '',
  passport_expiry_date: '',
  npwp_number: '',
  date_of_birth: '',
  place_of_birth: '',
  gender: '',
  religion: '',
  marital_status: '',
  dependents: '0',
  address: '',
  phone: '',
  personal_email: '',
  bank_name: '',
  bank_account_number: '',
  bank_account_holder: '',
};

const RELIGIONS = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Other'];

const BANKS = [
  'BCA',
  'Mandiri',
  'BNI',
  'BRI',
  'CIMB Niaga',
  'Permata',
  'Danamon',
  'OCBC',
  'Maybank',
  'BTN',
  'BSI',
  'Jago',
  'SeaBank',
  'Jenius (BTPN)',
  'Bank Mega',
  'Panin',
  'DBS',
  'UOB',
];
const OTHER_BANK = '__other__';

const SectionTitle: React.FC<{ n: number; children: React.ReactNode }> = ({ n, children }) => (
  <div className="flex items-center gap-2.5 pt-2">
    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
      {n}
    </span>
    <h2 className="text-sm font-semibold text-foreground">{children}</h2>
  </div>
);

export const PublicOnboardingPage: React.FC = () => {
  const { token = '' } = useParams();
  const { tr } = useLanguage();
  const base = `${API_BASE}/public/onboarding/${encodeURIComponent(token)}`;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [bankOther, setBankOther] = useState(false);
  const [done, setDone] = useState(false);

  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const isForeign = useMemo(
    () => Boolean(form.nationality.trim()) && !/^(indonesia|indonesian|wni|id)$/i.test(form.nationality.trim()),
    [form.nationality]
  );

  const load = useCallback(async () => {
    try {
      const res = await fetch(base);
      const data = await res.json().catch(() => ({})) as any;
      if (!res.ok) {
        setError(data.error || tr('Tautan tidak valid.', 'This link is not valid.'));
        return;
      }
      setCompanyName(data.company?.name || '');
      setJobTitle(data.invite?.job_title || '');
      setForm({
        ...EMPTY_FORM,
        full_name: data.invite?.full_name || '',
        phone: data.invite?.phone || '',
        personal_email: data.invite?.email || '',
        ...(data.data || {}),
      });
      if (data.data?.bank_name && !BANKS.includes(data.data.bank_name)) setBankOther(true);
    } catch {
      setError(tr('Gagal memuat formulir. Coba lagi nanti.', 'Failed to load the form. Please try again later.'));
    } finally {
      setLoading(false);
    }
  }, [base, tr]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({})) as any;
      if (!res.ok) throw new Error(data.error || tr('Gagal menyimpan data.', 'Failed to save your details.'));
      setDone(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const field = (key: string, label: string, opts: { required?: boolean; type?: string; placeholder?: string; inputMode?: 'numeric' | 'tel' | 'email' } = {}) => (
    <div className="space-y-1.5">
      <Label>
        {label}
        {opts.required && <span className="text-destructive"> *</span>}
      </Label>
      <Input
        type={opts.type || 'text'}
        inputMode={opts.inputMode}
        value={form[key] || ''}
        placeholder={opts.placeholder}
        onChange={(e) => set(key, e.target.value)}
        required={opts.required}
      />
    </div>
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="max-w-sm">
          <CardContent className="space-y-2 py-10 text-center">
            <AlertTriangle className="mx-auto text-amber-500" size={28} />
            <p className="text-sm font-semibold text-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="max-w-sm">
          <CardContent className="space-y-3 py-10 text-center">
            <CheckCircle2 className="mx-auto text-emerald-500" size={36} />
            <p className="text-base font-semibold text-foreground">{tr('Data berhasil dikirim', 'Details submitted')}</p>
            <p className="text-sm text-muted-foreground">
              {tr(
                'Terima kasih! Tim HR akan memproses data Anda. Anda dapat membuka tautan ini lagi untuk memperbarui data sebelum diproses.',
                'Thank you! The HR team will process your details. You can reopen this link to update them until they are processed.'
              )}
            </p>
            <Button variant="outline" size="sm" onClick={() => setDone(false)}>
              {tr('Ubah data', 'Edit details')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 py-8 px-4">
      <form onSubmit={submit} className="mx-auto max-w-2xl space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{companyName}</p>
          <h1 className="text-xl font-bold text-foreground">{tr('Formulir Data Karyawan Baru', 'New Employee Details')}</h1>
          <p className="text-sm text-muted-foreground">
            {jobTitle ? `${jobTitle} · ` : ''}
            {tr(
              'Lengkapi data berikut untuk keperluan kontrak. Kolom bertanda * wajib diisi.',
              'Please complete the details below for your contract. Fields marked * are required.'
            )}
          </p>
          <p className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck size={12} /> {tr('Data Anda hanya dapat dilihat oleh tim HR.', 'Your data is visible to the HR team only.')}
          </p>
        </div>

        <Card>
          <CardContent className="space-y-4 p-5">
            <SectionTitle n={1}>{tr('Data Pribadi', 'Personal Details')}</SectionTitle>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">{field('full_name', tr('Nama Lengkap (sesuai KTP/Paspor)', 'Full Name (as on ID/Passport)'), { required: true })}</div>
              {field('nationality', tr('Kewarganegaraan', 'Nationality'), { required: true })}
              {isForeign
                ? field('passport_number', tr('No. Paspor', 'Passport No.'), { required: true })
                : field('ktp_number', tr('No. KTP (16 digit)', 'KTP No. (16 digits)'), { required: true, inputMode: 'numeric' })}
              {isForeign && (
                <div className="space-y-1.5">
                  <Label>{tr('Paspor Berlaku Hingga', 'Passport Expiry')}</Label>
                  <DatePicker value={form.passport_expiry_date} onChange={(v) => set('passport_expiry_date', v)} placeholder={tr('Pilih tanggal', 'Pick date')} />
                </div>
              )}
              {field('npwp_number', tr('No. NPWP (jika ada)', 'NPWP / Tax ID (if any)'))}
              <div className="space-y-1.5">
                <Label>
                  {tr('Tanggal Lahir', 'Date of Birth')}
                  <span className="text-destructive"> *</span>
                </Label>
                <DatePicker value={form.date_of_birth} onChange={(v) => set('date_of_birth', v)} fromYear={1950} toYear={new Date().getFullYear() - 15} placeholder={tr('Pilih tanggal', 'Pick date')} />
              </div>
              {field('place_of_birth', tr('Tempat Lahir', 'Place of Birth'), { required: true })}
              <div className="space-y-1.5">
                <Label>
                  {tr('Jenis Kelamin', 'Gender')}
                  <span className="text-destructive"> *</span>
                </Label>
                <Select value={form.gender || '__none__'} onValueChange={(v) => set('gender', v === '__none__' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{tr('Pilih...', 'Select...')}</SelectItem>
                    <SelectItem value="male">{tr('Laki-laki', 'Male')}</SelectItem>
                    <SelectItem value="female">{tr('Perempuan', 'Female')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{tr('Agama', 'Religion')}</Label>
                <Select value={form.religion || '__none__'} onValueChange={(v) => set('religion', v === '__none__' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{tr('Pilih...', 'Select...')}</SelectItem>
                    {RELIGIONS.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>
                  {tr('Status Pernikahan', 'Marital Status')}
                  <span className="text-destructive"> *</span>
                </Label>
                <Select value={form.marital_status || '__none__'} onValueChange={(v) => set('marital_status', v === '__none__' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{tr('Pilih...', 'Select...')}</SelectItem>
                    <SelectItem value="single">{tr('Belum menikah', 'Single')}</SelectItem>
                    <SelectItem value="married">{tr('Menikah', 'Married')}</SelectItem>
                    <SelectItem value="divorced">{tr('Cerai', 'Divorced')}</SelectItem>
                    <SelectItem value="widowed">{tr('Janda/Duda', 'Widowed')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{tr('Jumlah Tanggungan (maks. 3)', 'Dependents (max 3)')}</Label>
                <Select value={form.dependents || '0'} onValueChange={(v) => set('dependents', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {['0', '1', '2', '3'].map((n) => (
                      <SelectItem key={n} value={n}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">{field('address', tr('Alamat Lengkap', 'Full Address'), { required: true })}</div>
              {field('phone', tr('No. Telepon / WhatsApp', 'Phone / WhatsApp'), { required: true, inputMode: 'tel' })}
              {field('personal_email', tr('Email Pribadi', 'Personal Email'), { required: true, type: 'email', inputMode: 'email' })}
            </div>

            <SectionTitle n={2}>{tr('Rekening Bank', 'Bank Account')}</SectionTitle>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>
                  {tr('Nama Bank', 'Bank Name')}
                  <span className="text-destructive"> *</span>
                </Label>
                <Select
                  value={bankOther ? OTHER_BANK : BANKS.includes(form.bank_name) ? form.bank_name : '__none__'}
                  onValueChange={(v) => {
                    if (v === OTHER_BANK) {
                      setBankOther(true);
                      set('bank_name', '');
                    } else {
                      setBankOther(false);
                      set('bank_name', v === '__none__' ? '' : v);
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{tr('Pilih bank...', 'Select bank...')}</SelectItem>
                    {BANKS.map((b) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                    <SelectItem value={OTHER_BANK}>{tr('Bank lain...', 'Other bank...')}</SelectItem>
                  </SelectContent>
                </Select>
                {bankOther && (
                  <Input
                    value={form.bank_name}
                    onChange={(e) => set('bank_name', e.target.value)}
                    placeholder={tr('Nama bank', 'Bank name')}
                    required
                  />
                )}
              </div>
              {field('bank_account_number', tr('No. Rekening', 'Account Number'), { required: true, inputMode: 'numeric' })}
              <div className="sm:col-span-2">{field('bank_account_holder', tr('Nama Pemilik Rekening', 'Account Holder Name'), { required: true })}</div>
            </div>
          </CardContent>
        </Card>

        <Button type="submit" className="w-full" disabled={saving}>
          {saving && <Loader2 size={14} className="animate-spin" />}
          {tr('Kirim Data', 'Submit Details')}
        </Button>
      </form>
    </div>
  );
};
