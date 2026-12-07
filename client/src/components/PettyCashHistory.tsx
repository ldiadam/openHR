import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';

interface PettyCashHistoryProps {
  history: any[];
}

const EXPENSE_ACTIONS = new Set([
  'PETTY_CASH_EXPENSE_ADDED',
  'PETTY_CASH_EXPENSE_UPDATED',
  'PETTY_CASH_EXPENSE_DELETED',
  'PETTY_CASH_RECEIPT_ADDED',
  'PETTY_CASH_RECEIPT_DELETED',
]);

function parseMeta(raw: unknown): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === 'object') return raw as Record<string, any>;
  try {
    return JSON.parse(String(raw));
  } catch {
    return {};
  }
}

export const PettyCashHistory: React.FC<PettyCashHistoryProps> = ({ history }) => {
  const { tr, formatDate, formatCurrency } = useLanguage();
  const [showExpenseLogs, setShowExpenseLogs] = useState(false);

  const { milestones, expenseLogs } = useMemo(() => {
    const ms: any[] = [];
    const ex: any[] = [];
    for (const item of history || []) {
      if (EXPENSE_ACTIONS.has(item.action)) ex.push(item);
      else ms.push(item);
    }
    return { milestones: ms, expenseLogs: ex };
  }, [history]);

  const formatAction = (item: any) => {
    const meta = parseMeta(item.new_values);
    switch (item.action) {
      case 'PETTY_CASH_REQUESTED':
        return {
          label: tr('Pengajuan dibuat', 'Request submitted'),
          detail: meta.requested_amount ? formatCurrency(Number(meta.requested_amount)) : null,
          dot: 'bg-muted-foreground',
        };
      case 'PETTY_CASH_APPROVED':
        return {
          label: tr('Disetujui & dicairkan', 'Approved & disbursed'),
          detail: meta.disbursed_amount ? formatCurrency(Number(meta.disbursed_amount)) : null,
          dot: 'bg-blue-600',
        };
      case 'PETTY_CASH_REJECTED':
        return {
          label: tr('Pengajuan ditolak', 'Request rejected'),
          detail: meta.note || null,
          dot: 'bg-rose-600',
        };
      case 'PETTY_CASH_CANCELLED':
        return {
          label: tr('Dibatalkan', 'Cancelled'),
          detail: null,
          dot: 'bg-muted-foreground',
        };
      case 'PETTY_CASH_REPORT_SUBMITTED':
        return {
          label: tr('Realisasi dikirim', 'Realization submitted'),
          detail: meta.total_realized != null ? formatCurrency(Number(meta.total_realized)) : null,
          dot: 'bg-amber-500',
        };
      case 'PETTY_CASH_REPORT_APPROVED':
        return {
          label: tr('Realisasi disetujui', 'Realization approved'),
          detail: meta.total_realized != null ? formatCurrency(Number(meta.total_realized)) : null,
          dot: 'bg-emerald-600',
        };
      case 'PETTY_CASH_REPORT_REJECTED':
        return {
          label: tr('Realisasi dikembalikan', 'Sent back for revision'),
          detail: meta.note || null,
          dot: 'bg-orange-500',
        };
      case 'PETTY_CASH_SETTLED':
        return {
          label:
            meta.settlement_type === 'returned'
              ? tr('Sisa dana dikembalikan', 'Remaining cash returned')
              : meta.settlement_type === 'carry_forward'
                ? tr('Saldo dibawa (Carry Forward)', 'Carried forward to next cycle')
                : tr('Saldo diselesaikan', 'Balance settled'),
          detail: meta.note || null,
          dot: 'bg-indigo-600',
        };
      case 'PETTY_CASH_EXPENSE_ADDED':
        return {
          label: tr('Pengeluaran dicatat', 'Expense added'),
          detail:
            [meta.description, meta.amount ? formatCurrency(Number(meta.amount)) : null]
              .filter(Boolean)
              .join(' · ') || null,
          dot: 'bg-muted-foreground/60',
        };
      case 'PETTY_CASH_EXPENSE_UPDATED':
        return {
          label: tr('Pengeluaran diubah', 'Expense updated'),
          detail:
            [meta.description, meta.amount ? formatCurrency(Number(meta.amount)) : null]
              .filter(Boolean)
              .join(' · ') || null,
          dot: 'bg-muted-foreground/60',
        };
      case 'PETTY_CASH_EXPENSE_DELETED':
        return {
          label: tr('Pengeluaran dihapus', 'Expense deleted'),
          detail: meta.description || null,
          dot: 'bg-rose-400',
        };
      default:
        return {
          label: String(item.action || '')
            .replace(/^PETTY_CASH_/, '')
            .replace(/_/g, ' ')
            .toLowerCase(),
          detail: null,
          dot: 'bg-muted-foreground/60',
        };
    }
  };

  if (!history || history.length === 0) return null;

  return (
    <section className="space-y-2 border-t border-border pt-3">
      <div className="flex items-center justify-between">
        <h4 className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          {tr('Riwayat Status', 'Status Timeline')}
        </h4>
        {expenseLogs.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowExpenseLogs((v) => !v)}
            className="h-6 gap-1 px-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground"
          >
            {showExpenseLogs ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            <span>
              {showExpenseLogs
                ? tr('Sembunyikan log item', 'Hide item logs')
                : tr(`${expenseLogs.length} log item`, `${expenseLogs.length} item logs`)}
            </span>
          </Button>
        )}
      </div>

      <div className="relative space-y-2 pl-3.5 before:absolute before:left-[4px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-border">
        {(showExpenseLogs ? history : milestones).map((item: any) => {
          const info = formatAction(item);
          return (
            <div key={item.id} className="relative flex items-start justify-between gap-2 text-[11px]">
              <span
                className={`absolute -left-3.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-card ${info.dot}`}
              />
              <div className="min-w-0">
                <span className="font-semibold text-foreground">{info.label}</span>
                {info.detail && (
                  <span className="ml-1.5 text-[10px] text-muted-foreground">· {info.detail}</span>
                )}
              </div>
              <span className="shrink-0 text-[10px] text-muted-foreground">
                {formatDate(item.created_at)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
};
