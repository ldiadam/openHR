import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export interface ConfirmOptions {
  title?: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

type Listener = (req: PendingConfirm | null) => void;
const listeners = new Set<Listener>();

export function confirmAction(options: ConfirmOptions | string): Promise<boolean> {
  const opts: ConfirmOptions = typeof options === 'string' ? { description: options } : options;
  return new Promise<boolean>((resolve) => {
    const req: PendingConfirm = { ...opts, resolve };
    listeners.forEach((fn) => fn(req));
  });
}

export const ConfirmDialogHost: React.FC = () => {
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  useEffect(() => {
    const handler: Listener = (req) => setPending(req);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  const close = (result: boolean) => {
    if (pending) {
      const resolve = pending.resolve;
      setPending(null);
      resolve(result);
    }
  };

  return (
    <Dialog open={Boolean(pending)} onOpenChange={(open) => !open && close(false)}>
      <DialogContent className="max-w-md p-0">
        {pending && (
          <>
            <DialogHeader>
              <DialogTitle>{pending.title || 'Konfirmasi'}</DialogTitle>
              <DialogDescription className="pt-1 leading-relaxed text-foreground/85">
                {pending.description}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => close(false)}>
                {pending.cancelLabel || 'Batal'}
              </Button>
              <Button
                type="button"
                variant={pending.destructive ? 'destructive' : 'default'}
                onClick={() => close(true)}
              >
                {pending.confirmLabel || 'Lanjutkan'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
