import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface ConnectAndroidQrModalProps {
  open: boolean;
  onClose: () => void;
}

export const ConnectAndroidQrModal: React.FC<ConnectAndroidQrModalProps> = ({ open, onClose }) => {
  const { tr } = useLanguage();
  const [qrServerUrl, setQrServerUrl] = useState(() => window.location.origin);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!open) return;
    fetch('/api/public/connect-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: any) => {
        if (data?.url) setQrServerUrl(data.url);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open || !qrServerUrl.trim()) return;
    QRCode.toDataURL(qrServerUrl.trim(), { width: 240, margin: 2 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [open, qrServerUrl]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-center">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode size={16} className="text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">
              {tr('Hubungkan App Android', 'Connect Android App')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {qrDataUrl && (
          <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
            <img src={qrDataUrl} alt="Server QR Code" className="h-52 w-52 rounded-lg" />
          </div>
        )}

        <p className="text-[11px] text-slate-500">
          {tr('Scan kode ini di aplikasi openHR ESS Android.', 'Scan this code in the openHR ESS Android app.')}
        </p>
      </div>
    </div>
  );
};
