import React, { useEffect, useState } from 'react';
import {
  Bug,
  RefreshCw,
  CheckCircle2,
  Trash2,
  Search,
  ChevronDown,
  ChevronUp,
  Server,
  Monitor,
  Cpu,
} from 'lucide-react';
import { apiFetch } from '../api';
import { toast } from 'sonner';
import { confirmAction } from '@/components/ui/confirm-dialog';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export const ErrorLogsPanel: React.FC = () => {
  const { tr } = useLanguage();
  const [logs, setLogs] = useState<any[]>([]);
  const [counts, setCounts] = useState({ total: 0, unresolved: 0, server: 0, client: 0, background: 0 });
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState('all');
  const [resolvedFilter, setResolvedFilter] = useState('0');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (source !== 'all') qs.set('source', source);
      if (resolvedFilter !== 'all') qs.set('resolved', resolvedFilter);
      if (search.trim()) qs.set('q', search.trim());
      qs.set('limit', '100');
      const res = await apiFetch(`/settings/error-logs?${qs.toString()}`);
      setLogs(res.logs || []);
      if (res.counts) setCounts(res.counts);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memuat log error.', 'Failed to load error logs.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [source, resolvedFilter]);

  const toggleResolve = async (id: string) => {
    try {
      await apiFetch(`/settings/error-logs/${id}/resolve`, { method: 'POST' });
      await load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleClear = async (mode: 'resolved' | 'all') => {
    const ok = await confirmAction({
      title: mode === 'all' ? tr('Hapus Semua Log Error?', 'Clear All Error Logs?') : tr('Hapus Log Selesai?', 'Clear Resolved Logs?'),
      description:
        mode === 'all'
          ? tr('Seluruh catatan error akan dihapus permanen.', 'All error log entries will be permanently deleted.')
          : tr('Catatan error yang sudah ditandai selesai akan dihapus.', 'Resolved error log entries will be deleted.'),
      confirmLabel: tr('Hapus', 'Clear'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: mode === 'all',
    });
    if (!ok) return;
    try {
      await apiFetch(`/settings/error-logs?mode=${mode}`, { method: 'DELETE' });
      toast.success(tr('Log error dibersihkan.', 'Error logs cleared.'));
      await load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const sourceIcon = (s: string) => {
    if (s === 'client') return <Monitor size={11} />;
    if (s === 'background') return <Cpu size={11} />;
    return <Server size={11} />;
  };

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-muted-foreground">{tr('Belum Selesai', 'Unresolved')}</div>
            <div className="mt-0.5 text-xl font-bold font-mono text-destructive">{counts.unresolved}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-muted-foreground">Server (5xx)</div>
            <div className="mt-0.5 text-xl font-bold font-mono text-foreground">{counts.server}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-muted-foreground">Client (Browser)</div>
            <div className="mt-0.5 text-xl font-bold font-mono text-foreground">{counts.client}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-muted-foreground">Background (SMTP/ATS)</div>
            <div className="mt-0.5 text-xl font-bold font-mono text-foreground">{counts.background}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Bug size={15} className="text-destructive" />
                <span>{tr('Log Error Aplikasi & Client', 'Application & Client Error Logs')}</span>
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                {tr(
                  'Menyimpan error 5xx, kegagalan background (email/ATS), dan crash browser. Otomatis dipangkas maksimal 1.000 entri / 30 hari (hemat kuota gratis).',
                  'Captures server 5xx errors, background failures (email/ATS), and browser crashes. Auto-pruned to 1,000 rows / 30 days (free-tier friendly).'
                )}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={load} disabled={loading}>
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                <span>{tr('Muat Ulang', 'Refresh')}</span>
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => handleClear('resolved')}>
                <Trash2 size={13} />
                <span>{tr('Bersihkan Selesai', 'Clear Resolved')}</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                load();
              }}
              className="relative flex-1 min-w-[200px]"
            >
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('Cari pesan, path, request ID, email...', 'Search message, path, request ID, email...')}
                className="pl-9 h-9 text-xs"
              />
            </form>

            <Select value={source} onValueChange={setSource}>
              <SelectTrigger className="w-[150px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr('Semua Sumber', 'All Sources')}</SelectItem>
                <SelectItem value="server">Server</SelectItem>
                <SelectItem value="client">Client</SelectItem>
                <SelectItem value="background">Background</SelectItem>
              </SelectContent>
            </Select>

            <Select value={resolvedFilter} onValueChange={setResolvedFilter}>
              <SelectTrigger className="w-[150px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">{tr('Belum Selesai', 'Unresolved')}</SelectItem>
                <SelectItem value="1">{tr('Sudah Selesai', 'Resolved')}</SelectItem>
                <SelectItem value="all">{tr('Semua Status', 'All Status')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Log List */}
          {loading ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              {tr('Memuat log error...', 'Loading error logs...')}
            </div>
          ) : logs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-10 text-center space-y-1">
              <CheckCircle2 size={22} className="mx-auto text-emerald-500" />
              <p className="text-xs font-medium text-foreground">
                {tr('Tidak ada error yang tercatat.', 'No error logs found.')}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {tr('Sistem berjalan normal tanpa error pada filter ini.', 'Everything looks healthy for the current filter.')}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => {
                const isOpen = expandedId === log.id;
                return (
                  <div
                    key={log.id}
                    className={`rounded-lg border p-3 transition-colors ${
                      log.resolved ? 'border-border bg-muted/20 opacity-75' : 'border-border bg-card'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={log.level === 'warn' ? 'warning' : 'destructive'}
                            className="text-[10px] uppercase font-mono"
                          >
                            {log.level}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] gap-1 uppercase font-mono">
                            {sourceIcon(log.source)}
                            {log.source}
                          </Badge>
                          {log.method && (
                            <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                              {log.method}
                            </span>
                          )}
                          {log.path && (
                            <span className="font-mono text-[11px] text-foreground truncate max-w-[320px]">
                              {log.path}
                            </span>
                          )}
                          {log.request_id && (
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {log.request_id}
                            </span>
                          )}
                        </div>

                        <div className="text-xs font-medium text-foreground break-words">{log.message}</div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="font-mono">{new Date(log.created_at).toLocaleString('id-ID')}</span>
                          {log.user_email && <span>· {log.user_email}</span>}
                          {log.status_code ? <span>· HTTP {log.status_code}</span> : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          variant={log.resolved ? 'secondary' : 'outline'}
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => toggleResolve(log.id)}
                        >
                          <CheckCircle2 size={12} />
                          <span>{log.resolved ? tr('Selesai', 'Resolved') : tr('Tandai Selesai', 'Resolve')}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => setExpandedId(isOpen ? null : log.id)}
                        >
                          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </Button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="mt-3 pt-3 border-t border-border space-y-2 text-[11px]">
                        {log.user_agent && (
                          <div className="text-muted-foreground">
                            <strong className="text-foreground">User-Agent:</strong> {log.user_agent}
                          </div>
                        )}
                        {log.metadata_json && (
                          <div>
                            <div className="font-semibold text-foreground mb-1">Metadata</div>
                            <pre className="rounded-md bg-muted/50 p-2.5 overflow-x-auto font-mono text-[10px] text-foreground/90">
                              {log.metadata_json}
                            </pre>
                          </div>
                        )}
                        {log.stack && (
                          <div>
                            <div className="font-semibold text-foreground mb-1">Stack Trace</div>
                            <pre className="rounded-md bg-muted/50 p-2.5 overflow-x-auto font-mono text-[10px] text-foreground/90 whitespace-pre-wrap">
                              {log.stack}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
