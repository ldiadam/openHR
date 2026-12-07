import React, { useEffect, useState } from 'react';
import { Bell, Clock, Play, RefreshCw, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api';
import { toast } from 'sonner';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface TmsReminderSchedulerCardProps {
  onRan?: () => void;
}

export const TmsReminderSchedulerCard: React.FC<TmsReminderSchedulerCardProps> = ({ onRan }) => {
  const { tr } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [items, setItems] = useState<any[]>([]);
  const [lastRun, setLastRun] = useState<any | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/settings/scheduler/tms');
      setPendingCount(Number(res.pending_count || 0));
      setItems(res.items || []);
      setLastRun(res.last_run || null);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memuat status pengingat TMS.', 'Failed to load TMS reminder status.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRunNow = async () => {
    setRunning(true);
    try {
      const res = await apiFetch('/settings/scheduler/tms/run', { method: 'POST' });
      toast.success(
        res.sent > 0
          ? tr(`Terkirim ${res.sent} email pengingat untuk ${res.due} tugas.`, `Sent ${res.sent} reminder email(s) for ${res.due} task(s).`)
          : tr('Pemeriksaan selesai — tidak ada pengingat yang jatuh tempo.', 'Check complete — no reminders due right now.')
      );
      await load();
      onRan?.();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menjalankan pengingat TMS.', 'Failed to run TMS reminders.'));
    } finally {
      setRunning(false);
    }
  };

  const stageVariant = (stage: string) => {
    if (stage === 'warning') return 'destructive' as const;
    if (stage === 'alert2' || stage === 'alert1') return 'warning' as const;
    return 'info' as const;
  };

  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Bell size={15} className="text-primary" />
              <span>{tr('Pengingat Otomatis TMS (Cron)', 'TMS Automated Reminders (Cron)')}</span>
              <Badge variant="outline" className="font-mono text-[10px]">
                */15 * * * *
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              {tr(
                'Berjalan otomatis setiap 15 menit (1 cron shared, hemat kuota gratis). Anda juga dapat memicu pengiriman manual jika ada pengingat tertunda.',
                'Runs automatically every 15 minutes (1 shared cron, free-tier friendly). You can also fire pending reminders manually here.'
              )}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={load} disabled={loading}>
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>{tr('Cek', 'Check')}</span>
            </Button>
            <Button type="button" size="sm" className="h-8 text-xs" onClick={handleRunNow} disabled={running}>
              <Play size={13} />
              <span>{running ? tr('Mengirim...', 'Running...') : tr('Jalankan Sekarang', 'Run Now')}</span>
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">{tr('Pengingat Tertunda:', 'Pending Reminders:')}</span>
            <Badge variant={pendingCount > 0 ? 'warning' : 'success'} className="font-mono">
              {pendingCount}
            </Badge>
          </div>
          {lastRun?.last_run_at && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-mono">
              <Clock size={12} />
              <span>
                {tr('Terakhir jalan:', 'Last run:')} {new Date(lastRun.last_run_at).toLocaleString('id-ID')}
              </span>
              {lastRun.last_summary && <span className="hidden sm:inline">· {lastRun.last_summary}</span>}
            </div>
          )}
        </div>

        {!loading && items.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
            <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
            <span>{tr('Tidak ada pengingat TMS yang tertunda saat ini.', 'No pending TMS reminders right now.')}</span>
          </div>
        ) : items.length > 0 ? (
          <div className="divide-y divide-border rounded-lg border border-border">
            {items.slice(0, 6).map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Badge variant={stageVariant(item.stage)} className="text-[10px] uppercase font-mono">
                      {item.stage}
                    </Badge>
                    <span className="font-mono text-[11px] text-muted-foreground">{item.reference_no}</span>
                    <span className="font-medium text-foreground truncate">{item.title}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    PIC: {item.assignee_name} {item.assignee_email ? `(${item.assignee_email})` : '(no email)'} · Due: {item.due_at}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
};
