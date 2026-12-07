import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Monitor, QrCode, Camera, LogIn, LogOut, RotateCcw } from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const KioskPage: React.FC = () => {
  const { tr } = useLanguage();
  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [lookupResult, setLookupResult] = useState<any>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [nowClock, setNowClock] = useState(new Date());
  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };
  const [loading, setLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((stream) => {
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {});
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const capturePhoto = (): string | null => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = Math.round((v.videoHeight / v.videoWidth) * 480);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
    setPhotoBase64(dataUrl);
    return dataUrl;
  };

  const handleLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!identifier.trim()) return;
    setLoading(true);
    setMsg(null);
    try {
      const res = await apiFetch('/attendance/kiosk/lookup', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
      setLookupResult(res);
    } catch (err: any) {
      setLookupResult(null);
      setMsg({ type: 'error', text: err?.message || tr('Karyawan tidak ditemukan.', 'Employee not found.') });
    } finally {
      setLoading(false);
    }
  };

  const handleClock = async (type: 'in' | 'out') => {
    if (!lookupResult?.employee) return;
    setLoading(true);
    setMsg(null);
    try {
      const snap = photoBase64 || capturePhoto();
      const res = await apiFetch('/attendance/kiosk/clock', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: lookupResult.employee.id,
          identifier,
          pin,
          type,
          photo_base64: snap || undefined,
          device_timestamp: new Date().toISOString(),
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setIdentifier('');
      setPin('');
      setLookupResult(null);
      setPhotoBase64(null);
    } catch (err: any) {
      setMsg({ type: 'error', text: err?.message || tr('Presensi Kiosk gagal.', 'Kiosk punch failed.') });
    } finally {
      setLoading(false);
    }
  };

  const resetKiosk = () => {
    setIdentifier('');
    setPin('');
    setLookupResult(null);
    setPhotoBase64(null);
    setMsg(null);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white rounded-3xl p-6 shadow-md">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
            <Monitor size={14} />
            {tr('Mode Kiosk Presensi Kantor', 'Shared Tablet Kiosk Mode')}
          </span>
          <h1 className="text-2xl font-bold mt-1">{tr('Pindai QR ID Card / Input NIK', 'Scan ID Card QR or Enter NIK')}</h1>
        </div>
        <div className="text-right">
          <div className="text-3xl font-mono font-extrabold tracking-tight">{nowClock.toLocaleTimeString()}</div>
          <div className="text-xs text-slate-300">{nowClock.toLocaleDateString()}</div>
        </div>
      </div>


      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Camera Preview */}
        <Card className="md:col-span-5">
          <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Camera size={15} /> {tr('Kamera Verifikasi', 'Verification Camera')}
            </span>
            <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={capturePhoto}>
              {tr('Ambil Foto', 'Snap Photo')}
            </Button>
          </div>
          <div className="aspect-square rounded-xl overflow-hidden bg-zinc-900 relative flex items-center justify-center">
            {photoBase64 ? (
              <img src={photoBase64} alt="Captured" className="w-full h-full object-cover" />
            ) : (
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
            )}
          </div>
          {photoBase64 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setPhotoBase64(null)}
            >
              {tr('Ulangi Foto', 'Retake Photo')}
            </Button>
          )}
          </CardContent>
        </Card>

        {/* Scanner / Input */}
        <Card className="md:col-span-7">
          <CardContent className="p-6 space-y-5">
          <form onSubmit={handleLookup} className="space-y-3">
            <Label className="block text-xs font-bold text-foreground">
              {tr('NIK Karyawan / URL QR ID Card', 'Employee NIK / ID Card QR String')}
            </Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <QrCode size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="NIK001 atau paste QR UUID..."
                  autoFocus
                  className="h-10 rounded-xl pl-10 pr-3 text-sm font-mono"
                />
              </div>
              <Button
                type="submit"
                disabled={loading || !identifier.trim()}
                className="h-10 rounded-xl px-5 font-bold"
              >
                {tr('Cari', 'Lookup')}
              </Button>
            </div>
          </form>

          {lookupResult?.employee && (
            <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-lg font-extrabold text-foreground">{lookupResult.employee.full_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {lookupResult.employee.nik} · {lookupResult.employee.job_title} · {lookupResult.employee.branch_name || '-'}
                  </p>
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={resetKiosk} className="h-8 w-8 text-muted-foreground hover:text-foreground">
                  <RotateCcw size={16} />
                </Button>
              </div>

              <div className="text-xs text-muted-foreground">
                {tr('Status Hari Ini:', 'Today Status:')}{' '}
                <strong className="text-foreground uppercase">
                  {lookupResult.todayStatus === 'clocked_in'
                    ? `${tr('Sudah Masuk', 'Clocked In')} (${lookupResult.clockInTime})`
                    : lookupResult.todayStatus === 'completed'
                      ? `${tr('Selesai', 'Completed')} (${lookupResult.clockInTime} - ${lookupResult.clockOutTime})`
                      : tr('Belum Presensi', 'Not Clocked In')}
                </strong>
              </div>

              {lookupResult.employee.has_pin && !lookupResult.employee.matched_via_qr && (
                <div>
                  <Label className="block text-xs font-bold text-foreground mb-1">
                    {tr('PIN Kiosk Karyawan', 'Employee Kiosk PIN')}
                  </Label>
                  <Input
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="****"
                    className="rounded-xl text-sm font-mono"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <Button
                  type="button"
                  disabled={loading || lookupResult.todayStatus !== 'none'}
                  onClick={() => handleClock('in')}
                  className="h-auto rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  <LogIn size={18} />
                  {tr('Presensi Masuk', 'Clock In')}
                </Button>
                <Button
                  type="button"
                  disabled={loading || lookupResult.todayStatus !== 'clocked_in'}
                  onClick={() => handleClock('out')}
                  className="h-auto rounded-2xl bg-rose-600 px-4 py-3.5 text-sm font-bold text-white hover:bg-rose-700"
                >
                  <LogOut size={18} />
                  {tr('Presensi Pulang', 'Clock Out')}
                </Button>
              </div>
            </div>
          )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
