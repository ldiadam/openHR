import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ShieldCheck, ShieldOff, Copy, Check, X, KeyRound } from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';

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
  const [err, setErr] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    setErr(null);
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
      setErr(e.message || 'Error');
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

  if (!isOpen) return null;

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    try {
      const res = await apiFetch('/auth/2fa/verify-setup', {
        method: 'POST',
        body: JSON.stringify({ code: code.trim() }),
      });
      setEnabled(true);
      setBackupCodes(res.backupCodes || []);
      onChanged?.(true);
    } catch (e: any) {
      setErr(e.message || tr('Kode tidak valid', 'Invalid code'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    try {
      await apiFetch('/auth/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ password: disablePassword, code: disableCode.trim() }),
      });
      setEnabled(false);
      onChanged?.(false);
      await loadStatus();
    } catch (e: any) {
      setErr(e.message || tr('Gagal menonaktifkan 2FA', 'Failed to disable 2FA'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} className="text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">
              {tr('Autentikasi Dua Faktor (2FA)', 'Two-Factor Authentication (2FA)')}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X size={18} />
          </button>
        </div>

        {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">{err}</div>}

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">{tr('Memuat...', 'Loading...')}</div>
        ) : backupCodes ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
              {tr(
                '2FA aktif! Simpan kode cadangan ini di tempat aman (masing-masing hanya 1x pakai):',
                '2FA is now active! Save these one-time recovery backup codes somewhere safe:'
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3 font-mono text-xs text-slate-800">
              {backupCodes.map((bc) => (
                <div key={bc} className="text-center py-1 rounded bg-white border border-slate-100">{bc}</div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(backupCodes.join('\n'));
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="w-full py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              <span>{copied ? tr('Tersalin', 'Copied') : tr('Salin Semua Kode', 'Copy Backup Codes')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer"
            >
              {tr('Selesai', 'Done')}
            </button>
          </div>
        ) : enabled ? (
          <form onSubmit={handleDisable} className="space-y-3">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-center justify-between">
              <span className="font-semibold">{tr('Status: 2FA Aktif', 'Status: 2FA Enabled')}</span>
              <span className="text-[11px]">{tr(`${backupRemaining} kode cadangan`, `${backupRemaining} backup codes`)}</span>
            </div>
            <p className="text-xs text-slate-500">
              {tr('Untuk menonaktifkan 2FA, masukkan kata sandi dan kode Authenticator saat ini:', 'To disable 2FA, enter your password and current Authenticator code:')}
            </p>
            <input
              type="password"
              required
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
              placeholder={tr('Kata sandi saat ini', 'Current password')}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={disableCode}
              onChange={(e) => setDisableCode(e.target.value)}
              placeholder={tr('Kode 6 digit atau kode cadangan', '6-digit code or backup code')}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ShieldOff size={14} />
              <span>{submitting ? '...' : tr('Nonaktifkan 2FA', 'Disable 2FA')}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleEnable} className="space-y-3">
            <p className="text-xs text-slate-600">
              {tr(
                'Scan QR ini di Authenticator bawaan openHR APK (atau Google/Microsoft Authenticator), lalu masukkan kode 6 digit:',
                'Scan this QR in openHR APK Built-in Authenticator (or Google/Microsoft Authenticator), then enter the 6-digit code:'
              )}
            </p>
            {qrUrl && (
              <div className="flex justify-center p-3 rounded-xl bg-slate-50 border border-slate-200">
                <img src={qrUrl} alt="2FA QR Code" className="w-40 h-40" />
              </div>
            )}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] text-slate-400 uppercase font-bold">{tr('Kunci Manual (Base32)', 'Manual Secret Key')}</p>
                <p className="text-xs font-mono font-bold text-slate-800 truncate">{secret}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(secret);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer shrink-0"
              >
                {copied ? tr('Disalin', 'Copied') : tr('Salin', 'Copy')}
              </button>
            </div>
            <div className="relative">
              <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder={tr('Masukkan 6 digit kode', 'Enter 6-digit code')}
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2.5 text-sm font-mono tracking-widest"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || code.length !== 6}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? '...' : tr('Aktifkan 2FA', 'Verify & Enable 2FA')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
