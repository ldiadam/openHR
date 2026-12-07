import React from 'react';
import { CheckCircle2, FileText } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

/**
 * Public post-signing landing page.
 *
 * DocuSeal's completed_redirect_url must be reachable without a session — the
 * signer is usually an external party (employee, manager, HR inbox) with no
 * openHR login. Pointing it at /documents dropped them on the auth guard and
 * bounced to /login, which looked like the signature had failed.
 *
 * The request id in the URL is an opaque id; it reveals nothing on its own and
 * the page performs no authenticated read.
 */
export const SigningComplete: React.FC = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md rounded-3xl shadow-sm">
        <CardContent className="p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={32} />
          </div>

          <h1 className="mt-4 text-xl font-black tracking-tight text-foreground">
            Tanda tangan terkirim
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Terima kasih. Dokumen Anda sudah ditandatangani dan tersimpan dengan aman.
          </p>

          <p className="mt-4 rounded-xl border border-border bg-muted/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
            Anda dapat menutup halaman ini. HR akan menerima salinan dokumen beserta jejak auditnya
            secara otomatis.
          </p>

          <div className="mt-6 flex items-center justify-center gap-1.5 text-[10px] font-medium text-muted-foreground">
            <FileText size={12} />
            openHR · Dokumen &amp; Tanda Tangan
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
