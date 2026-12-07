import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { reportClientError } from '../utils/errorReporter';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorRef: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorRef: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi kesalahan pada tampilan aplikasi.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    void reportClientError({
      message: error?.message || 'React render error',
      stack: error?.stack,
      componentStack: info?.componentStack || undefined,
      kind: 'react_boundary',
    }).then((ref) => {
      if (ref) {
        this.setState({ errorRef: ref });
      }
    });
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <Card className="w-full max-w-md border-border">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2.5 text-destructive">
              <AlertTriangle size={20} />
              <CardTitle className="text-base text-foreground">
                Terjadi Kesalahan / Something went wrong
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Aplikasi mengalami kendala tak terduga dan laporan error telah dicatat secara otomatis.
              Muat ulang halaman untuk melanjutkan.
            </p>

            {this.state.errorMessage && (
              <div className="rounded-lg border border-border bg-muted/40 p-3 font-mono text-[11px] text-foreground/85 break-words">
                {this.state.errorMessage}
              </div>
            )}

            {this.state.errorRef && (
              <div className="text-[11px] font-mono text-muted-foreground">
                Ref: {this.state.errorRef}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="button" size="sm" onClick={() => window.location.reload()}>
                <RefreshCw size={13} />
                <span>Muat Ulang / Reload</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  window.location.href = '/';
                }}
              >
                <Home size={13} />
                <span>Beranda / Home</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
}
