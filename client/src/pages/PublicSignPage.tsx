import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  PenTool,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { SignaturePad } from '@/components/SignaturePad';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface PartyStatus {
  name: string;
  title?: string;
  email?: string | null;
  signed_by_name?: string | null;
  signed_at?: string | null;
}

interface PublicSignPayload {
  company: {
    name: string;
    logo_url: string | null;
  };
  request: {
    id: string;
    title: string;
    current_role: 'company' | 'employee';
    current_role_label: string;
    current_signer_name: string;
    current_signer_email: string | null;
    current_signed: boolean;
    status: 'pending' | 'partially_signed' | 'signed' | 'cancelled';
    expires_at: string;
    original_file_name: string;
    original_sha256: string | null;
    company_signer: PartyStatus | null;
    employee_signer: PartyStatus;
    pdf_url: string;
    signed_pdf_url: string | null;
  };
}

export const PublicSignPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { tr } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<PublicSignPayload | null>(null);

  const [signerName, setSignerName] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pdfVersion, setPdfVersion] = useState(0);

  const loadPayload = async () => {
    if (!token) return;
    const res = await fetch(`/api/public/sign/${encodeURIComponent(token)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as any).error || tr('Tautan tidak tersedia.', 'Link unavailable.'));
    const typed = data as PublicSignPayload;
    setPayload(typed);
    setSignerName(typed.request.current_signer_name || '');
    document.title = `${typed.request.title} — ${typed.company.name}`;
  };

  useEffect(() => {
    if (!token) {
      setError(tr('Tautan tanda tangan tidak valid.', 'Invalid signing link.'));
      setLoading(false);
      return;
    }
    let cancelled = false;
    loadPayload()
      .catch((err: any) => {
        if (!cancelled) setError(err.message || tr('Gagal memuat dokumen.', 'Failed to load document.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !payload) return;
    if (!signerName.trim()) {
      toast.error(tr('Nama lengkap wajib diisi.', 'Full name is required.'));
      return;
    }
    if (!signatureDataUrl) {
      toast.error(tr('Silakan buat atau unggah tanda tangan Anda.', 'Please draw or upload your signature.'));
      return;
    }
    if (!agreed) {
      toast.error(tr('Centang kotak persetujuan terlebih dahulu.', 'Please check the agreement box first.'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/sign/${encodeURIComponent(token)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signer_name: signerName.trim(),
          signature_base64: signatureDataUrl,
          agreed: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).error || tr('Gagal menyimpan tanda tangan.', 'Failed to sign document.'));

      await loadPayload();
      setPdfVersion((v) => v + 1);
      toast.success((data as any).message || tr('Dokumen berhasil ditandatangani!', 'Document signed successfully!'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menandatangani dokumen.', 'Failed to sign document.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-muted/30 p-6">
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>{tr('Memuat dokumen...', 'Loading document...')}</span>
        </div>
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-muted/30 p-6">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center p-8 text-center">
            <AlertCircle className="mb-3 h-10 w-10 text-destructive" />
            <h1 className="text-lg font-semibold text-foreground">
              {tr('Tautan Tidak Tersedia', 'Signing Link Unavailable')}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {error || tr('Dokumen tidak ditemukan.', 'Document not found.')}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { company, request } = payload;
  const isFullySigned = request.status === 'signed';
  const currentHasSigned = request.current_signed;
  const previewSrc = `${request.pdf_url}?v=${pdfVersion}#view=FitH`;

  return (
    <div className="min-h-svh bg-muted/30 text-foreground">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={company.logo_url || '/openhr-icon.png'}
              alt={company.name}
              className="h-8 w-8 shrink-0 rounded-md object-contain"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-foreground">{company.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {tr('Tanda Tangan Elektronik', 'Electronic Signature')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isFullySigned ? (
              <Badge variant="success">{tr('Lengkap Ditandatangani', 'Fully Signed')}</Badge>
            ) : currentHasSigned ? (
              <Badge variant="info">{tr('Menunggu Pihak Lain', 'Awaiting Counter-Sign')}</Badge>
            ) : (
              <Badge variant="warning">{tr('Menunggu Tanda Tangan', 'Awaiting Signature')}</Badge>
            )}
            <LanguageSwitcher compact />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        {/* Document Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {request.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {tr('Anda menandatangani sebagai:', 'Signing as:')}{' '}
              <span className="font-semibold text-foreground">{request.current_signer_name}</span>{' '}
              <span className="text-xs">({request.current_role_label})</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <a href={request.pdf_url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
                <span>{tr('Buka PDF', 'Open PDF')}</span>
              </a>
            </Button>
            {request.signed_pdf_url && (
              <Button asChild size="sm">
                <a href={request.signed_pdf_url}>
                  <Download className="h-4 w-4" />
                  <span>{tr('Unduh PDF Bertanda Tangan', 'Download Signed PDF')}</span>
                </a>
              </Button>
            )}
          </div>
        </div>

        {/* Signer Status Strip (shows Company Director/Manager + Employee) */}
        <div className={`grid gap-3 ${request.company_signer ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
          {request.company_signer && (
            <Card className={request.company_signer.signed_at ? 'border-emerald-500/30 bg-emerald-500/5' : ''}>
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {tr('Pihak Perusahaan', 'Company')} · {request.company_signer.title || 'Director / Manager'}
                  </p>
                  <p className="truncate text-sm font-semibold text-foreground">
                    {request.company_signer.signed_by_name || request.company_signer.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {request.company_signer.signed_at
                      ? `${tr('Ditandatangani', 'Signed')} · ${new Date(request.company_signer.signed_at).toLocaleString()}`
                      : tr('Menunggu tanda tangan', 'Awaiting signature')}
                  </p>
                </div>
                {request.company_signer.signed_at ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <Clock className="h-5 w-5 shrink-0 text-amber-600" />
                )}
              </CardContent>
            </Card>
          )}

          <Card className={request.employee_signer.signed_at ? 'border-emerald-500/30 bg-emerald-500/5' : ''}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {tr('Karyawan / Kandidat', 'Employee / New Hire')}
                </p>
                <p className="truncate text-sm font-semibold text-foreground">
                  {request.employee_signer.signed_by_name || request.employee_signer.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {request.employee_signer.signed_at
                    ? `${tr('Ditandatangani', 'Signed')} · ${new Date(request.employee_signer.signed_at).toLocaleString()}`
                    : tr('Menunggu tanda tangan', 'Awaiting signature')}
                </p>
              </div>
              {request.employee_signer.signed_at ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <Clock className="h-5 w-5 shrink-0 text-amber-600" />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Document Preview (White surface for legibility) */}
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border py-3 px-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="truncate">{request.original_file_name}</span>
            </div>
            <a
              href={request.signed_pdf_url || request.pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-primary hover:underline"
            >
              {tr('Layar Penuh', 'Full Screen')}
            </a>
          </CardHeader>
          <div className="bg-white">
            <iframe
              src={previewSrc}
              title={request.title}
              className="h-[540px] w-full border-0 sm:h-[640px]"
            />
          </div>
        </Card>

        {/* Signing Form (only if current party has not signed yet) */}
        {!currentHasSigned ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <PenTool className="h-4 w-4 text-primary" />
                <span>
                  {tr('Tanda Tangani Dokumen', 'Sign Document')} ({request.current_role_label})
                </span>
              </CardTitle>
              <CardDescription>
                {tr(
                  'Pastikan Anda telah membaca seluruh isi dokumen di atas sebelum membubuhkan tanda tangan.',
                  'Please review the full document above before signing below.'
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="sign-full-name">
                    {tr('Nama Lengkap', 'Full Legal Name')} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="sign-full-name"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder={tr('Masukkan nama lengkap Anda', 'Enter your full legal name')}
                    required
                  />
                </div>

                {/* SignaturePad keeps white drawing surface */}
                <SignaturePad
                  value={signatureDataUrl}
                  onChange={setSignatureDataUrl}
                  label={tr('Tanda Tangan', 'Your Signature')}
                  hint={tr('Gambar tanda tangan di sini atau unggah gambar', 'Draw your signature here or upload an image')}
                  height={160}
                />

                <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3.5">
                  <input
                    id="sign-agree"
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-border accent-primary cursor-pointer"
                  />
                  <Label htmlFor="sign-agree" className="cursor-pointer text-xs leading-relaxed text-foreground font-normal">
                    {tr(
                      'Saya menyatakan telah membaca, memahami, dan menyetujui isi dokumen ini serta setuju bahwa tanda tangan elektronik ini sah dan mengikat.',
                      'I confirm that I have read, understood, and agree to this document and consent to sign it electronically.'
                    )}
                  </Label>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      {tr(
                        'Sertifikat tanda tangan & stempel waktu akan dilampirkan otomatis ke PDF.',
                        'A signature certificate and timestamp will be stamped onto the signed PDF.'
                      )}
                    </span>
                  </p>
                  <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenTool className="h-4 w-4" />}
                    <span>{submitting ? tr('Menyimpan...', 'Signing...') : tr('Tanda Tangani Dokumen', 'Sign Document')}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-emerald-500/30 bg-emerald-500/5">
            <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">
                    {isFullySigned
                      ? tr('Dokumen telah ditandatangani lengkap oleh semua pihak', 'Document fully signed by all parties')
                      : tr('Tanda tangan Anda telah tersimpan', 'Your signature has been recorded')}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isFullySigned
                      ? tr('Anda dapat mengunduh salinan final PDF bertanda tangan di samping.', 'You can download the final signed PDF copy.')
                      : tr('Menunggu tanda tangan dari pihak lainnya. Anda tetap dapat mengunduh salinan saat ini.', 'Awaiting signature from the other party. You can download the current copy anytime.')}
                  </p>
                </div>
              </div>
              {request.signed_pdf_url && (
                <Button asChild>
                  <a href={request.signed_pdf_url}>
                    <Download className="h-4 w-4" />
                    <span>{tr('Unduh PDF', 'Download PDF')}</span>
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
};
