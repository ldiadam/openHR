import * as React from 'react';
import { Toaster as Sonner } from 'sonner';

type ToasterProps = React.ComponentProps<typeof Sonner>;

export function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast bg-white text-slate-900 border border-slate-200 shadow-lg rounded-xl',
          description: 'text-slate-500',
          actionButton: 'bg-primary text-white',
          cancelButton: 'bg-slate-100 text-slate-700',
        },
      }}
      {...props}
    />
  );
}
