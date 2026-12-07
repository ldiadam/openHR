import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { PlayStoreBadge } from './PlayStoreBadge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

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

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-xs p-0">
        <DialogHeader className="px-5 py-3.5">
          <DialogTitle className="flex items-center gap-2 text-sm">
            <QrCode size={16} className="text-primary" />
            <span>{tr('Hubungkan App Android', 'Connect Android App')}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 p-5 text-center">
          {qrDataUrl && (
            <div className="flex justify-center rounded-xl border border-border bg-white p-3">
              <img src={qrDataUrl} alt="Server QR Code" className="h-52 w-52 rounded-lg" />
            </div>
          )}

          <p className="text-[11px] text-muted-foreground">
            {tr('Scan kode ini di aplikasi openHR ESS Android.', 'Scan this code in the openHR ESS Android app.')}
          </p>

          <div className="pt-1">
            <PlayStoreBadge className="w-full" />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
