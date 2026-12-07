import React from 'react';
import { Edit } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

interface PayrollAdjustModalProps {
  isOpen: boolean;
  adjustItem: any;
  attBonus: string;
  setAttBonus: (val: string) => void;
  commBonus: string;
  setCommBonus: (val: string) => void;
  otherDed: string;
  setOtherDed: (val: string) => void;
  otherReason: string;
  setOtherReason: (val: string) => void;
  payFullMonth: boolean;
  setPayFullMonth: (val: boolean) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  formatCurrency: (val: number) => string;
  tr: (id: string, en: string) => string;
}

export const PayrollAdjustModal: React.FC<PayrollAdjustModalProps> = ({
  isOpen,
  adjustItem,
  attBonus,
  setAttBonus,
  commBonus,
  setCommBonus,
  otherDed,
  setOtherDed,
  otherReason,
  setOtherReason,
  payFullMonth,
  setPayFullMonth,
  onClose,
  onSubmit,
  formatCurrency,
  tr,
}) => {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm p-0">
        <DialogHeader className="flex-row items-center gap-3 space-y-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
            <Edit size={18} />
          </div>
          <div className="min-w-0">
            <DialogTitle>
              {tr('Penyesuaian Item Payroll', 'Payroll Item Adjustment')}
            </DialogTitle>
            <DialogDescription className="truncate text-[11px]">
              {tr('Karyawan:', 'Employee:')} <strong className="text-foreground">{adjustItem?.employee_name}</strong>
            </DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex flex-col">
          <div className="space-y-3 px-6 py-4 text-xs">
            {adjustItem && Number(adjustItem.days_worked) < Number(adjustItem.expected_working_days) && (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3">
                <div className="min-w-0">
                  <Label htmlFor="pay-full-month" className="block cursor-pointer text-xs font-bold text-foreground">
                    {tr('Bayar Penuh 1 Bulan (Tanpa Prorate)', 'Pay Full Month (No Prorate)')}
                  </Label>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {tr(
                      `Hari kerja ${adjustItem.days_worked}/${adjustItem.expected_working_days}. Aktifkan untuk membayar gaji pokok penuh (${formatCurrency(adjustItem.base_salary)}).`,
                      `Worked ${adjustItem.days_worked}/${adjustItem.expected_working_days} days. Enable to pay full base salary (${formatCurrency(adjustItem.base_salary)}).`
                    )}
                  </p>
                </div>
                <Switch
                  id="pay-full-month"
                  checked={payFullMonth}
                  onCheckedChange={setPayFullMonth}
                  className="mt-0.5"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label>{tr('Bonus Kehadiran (Rp)', 'Attendance Bonus (Rp)')}</Label>
              <Input
                type="number"
                value={attBonus}
                onChange={(e) => setAttBonus(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label>{tr('Komisi / Bonus (Rp)', 'Commission / Bonus (Rp)')}</Label>
              <Input
                type="number"
                value={commBonus}
                onChange={(e) => setCommBonus(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label>{tr('Potongan Lain-Lain (Rp)', 'Other Deductions (Rp)')}</Label>
              <Input
                type="number"
                value={otherDed}
                onChange={(e) => setOtherDed(e.target.value)}
                className="text-xs font-bold text-rose-600 dark:text-rose-400"
              />
            </div>

            <div className="space-y-1">
              <Label>{tr('Alasan Penyesuaian', 'Adjustment Reason')}</Label>
              <Textarea
                rows={2}
                value={otherReason}
                onChange={(e) => setOtherReason(e.target.value)}
                placeholder={tr('Koreksi kelebihan bayar bulan lalu...', 'Correction of last month overpayment...')}
                className="min-h-[60px] text-xs"
              />
            </div>
          </div>

          <DialogFooter className="bg-muted/30">
            <Button type="button" variant="outline" onClick={onClose}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button type="submit">
              {tr('Simpan Perubahan', 'Save Changes')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
