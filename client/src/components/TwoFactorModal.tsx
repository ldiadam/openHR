import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { toast } from 'sonner';
import { ShieldCheck, ShieldOff, Copy, Check, KeyRound } from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

interface TwoFactorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChanged?: (enabled: boolean) => void;
}

export const TwoFactorModal: React.FC<TwoFactorModalProps> = ({ isOpen, onClose, onChanged }) => {
  const { tr } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [backupRemaining, setBackupRemaining] = useState(0);

  const [secret, setSecret] = useState('');
  const [otpauthUri, setOtpauthUri] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [code, setCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/auth/2fa/status');
      setEnabled(Boolean(res.enabled));
      setBackupRemaining(Number(res.backupCodesRemaining || 0));
      if (!res.enabled) {
        const setup = await apiFetch('/auth/2fa/setup', { method: 'POST' });
        setSecret(setup.secret || '');
        setOtpauthUri(setup.otpauthUri || '');
      }
    } catch (e: any) {
      toast.error(e.message || 'Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setCode('');
    setBackupCodes(null);
    setDisablePassword('');
    setDisableCode('');
    loadStatus();
  }, [isOpen]);

  useEffect(() => {
    if (!otpauthUri) return;
    QRCode.toDataURL(otpauthUri, { width: 200, margin: 1 })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [otpauthUri]);

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch('/auth/2fa/verify-setup', {
        method: 'POST',
        body: JSON.stringify({ code: code.trim() }),
      });
      setEnabled(true);
      setBackupCodes(res.backupCodes || []);
      onChanged?.(true);
      toast.success(tr('2FA berhasil diaktifkan.', '2FA enabled successfully.'));
    } catch (e: any) {
      toast.error(e.message || tr('Kode tidak valid', 'Invalid code'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/auth/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ password: disablePassword, code: disableCode.trim() }),
      });
      setEnabled(false);
      onChanged?.(false);
      toast.success(tr('2FA telah dinonaktifkan.', '2FA has been disabled.'));
      await loadStatus();
    } catch (e: any) {
      toast.error(e.message || tr('Gagal menonaktifkan 2FA', 'Failed to disable 2FA'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md p-0">
        <DialogHeader className="px-5 py-3.5">
          <DialogTitle className="flex items-center gap-2 text-sm">
            <ShieldCheck size={18} className="text-primary" />
            <span>{tr('Autentikasi Dua Faktor (2FA)', 'Two-Factor Authentication (2FA)')}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[75vh] overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">{tr('Memuat...', 'Loading...')}</div>
          ) : backupCodes ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                {tr(
                  '2FA aktif! Simpan kode cadangan ini di tempat aman (masing-masing hanya 1x pakai):',
                  '2FA is now active! Save these one-time recovery backup codes somewhere safe:'
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 border border-border p-3 font-mono text-xs text-foreground">
                {backupCodes.map((bc) => (
                  <div key={bc} className="text-center py-1 rounded bg-card border border-border">{bc}</div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  navigator.clipboard?.writeText(backupCodes.join('\n'));
                  setCopied(true);
                  toast.success(tr('Kode cadangan disalin.', 'Backup codes copied.'));
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                <span>{copied ? tr('Tersalin', 'Copied') : tr('Salin Semua Kode', 'Copy Backup Codes')}</span>
              </Button>
              <Button type="button" className="w-full" onClick={onClose}>
                {tr('Selesai', 'Done')}
              </Button>
            </div>
          ) : enabled ? (
            <form onSubmit={handleDisable} className="space-y-3">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
                <span className="font-semibold">{tr('Status: 2FA Aktif', 'Status: 2FA Enabled')}</span>
                <Badge variant="success">{tr(`${backupRemaining} kode cadangan`, `${backupRemaining} backup codes`)}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {tr('Untuk menonaktifkan 2FA, masukkan kata sandi dan kode Authenticator saat ini:', 'To disable 2FA, enter your password and current Authenticator code:')}
              </p>
              <Input
                type="password"
                required
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                placeholder={tr('Kata sandi saat ini', 'Current password')}
                className="text-xs"
              />
              <Input
                type="text"
                required
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                placeholder={tr('Kode 6 digit atau kode cadangan', '6-digit code or backup code')}
                className="text-xs font-mono"
              />
              <Button
                type="submit"
                variant="destructive"
                disabled={submitting}
                className="w-full"
              >
                <ShieldOff size={14} />
                <span>{submitting ? '...' : tr('Nonaktifkan 2FA', 'Disable 2FA')}</span>
              </Button>
            </form>
          ) : (
            <form onSubmit={handleEnable} className="space-y-3">
              <p className="text-xs text-muted-foreground">
                {tr(
                  'Scan QR ini di Authenticator bawaan openHR APK (atau Google/Microsoft Authenticator), lalu masukkan kode 6 digit:',
                  'Scan this QR in openHR APK Built-in Authenticator (or Google/Microsoft Authenticator), then enter the 6-digit code:'
                )}
              </p>
              {qrUrl && (
                <div className="flex justify-center p-3 rounded-xl bg-white border border-border">
                  <img src={qrUrl} alt="2FA QR Code" className="w-40 h-40" />
                </div>
              )}
              <div className="rounded-xl bg-muted/40 border border-border p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold">{tr('Kunci Manual (Base32)', 'Manual Secret Key')}</p>
                  <p className="text-xs font-mono font-bold text-foreground truncate">{secret}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(secret);
                    setCopied(true);
                    toast.success(tr('Kunci disalin.', 'Secret key copied.'));
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="shrink-0"
                >
                  {copied ? tr('Disalin', 'Copied') : tr('Salin', 'Copy')}
                </Button>
              </div>
              <div className="relative">
                <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder={tr('Masukkan 6 digit kode', 'Enter 6-digit code')}
                  className="pl-9 font-mono tracking-widest"
                />
              </div>
              <Button
                type="submit"
                disabled={submitting || code.length !== 6}
                className="w-full"
              >
                {submitting ? '...' : tr('Aktifkan 2FA', 'Verify & Enable 2FA')}
              </Button>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
