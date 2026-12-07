import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  Eye,
  FileSpreadsheet,
  Filter,
} from 'lucide-react';
import { apiFetch, apiFetchMeta, downloadFile, getLocalMonthString } from '../api';
import { PageSkeleton } from '../components/Skeleton';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DataTable } from '@/components/ui/data-table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export const HRKasbon: React.FC = () => {
  const { tr, formatDate, formatCurrency } = useLanguage();
  const [reimbursements, setReimbursements] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [includeSalary, setIncludeSalary] = useState(true);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  // Review Dialog state (replaces browser prompt)
  const [reviewTarget, setReviewTarget] = useState<{ id: string; status: 'approved' | 'rejected' } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Filters
  const [selectedMonth, setSelectedMonth] = useState<string>(getLocalMonthString());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  const loadData = async () => {
    setLoading(true);
    try {
      const [rRes, eRes] = await Promise.all([
        apiFetch(
          `/kasbon/reimbursements?month=${selectedMonth}&status=${selectedStatus}${
            selectedEmployeeId ? `&employee_id=${selectedEmployeeId}` : ''
          }`
        ),
        apiFetchMeta('/employees'),
      ]);
      setReimbursements(rRes.reimbursements || []);
      setEmployees(eRes.employees || []);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memuat data klaim.', 'Failed to load claims.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedMonth, selectedEmployeeId, selectedStatus]);

  const openReview = (id: string, status: 'approved' | 'rejected') => {
    setReviewTarget({ id, status });
    setReviewNote('');
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    try {
      const res = await apiFetch(`/kasbon/reimbursements/${reviewTarget.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status: reviewTarget.status, note: reviewNote.trim() || null }),
      });
      toast.success(res.message || tr('Status klaim diperbarui.', 'Claim status updated.'));
      setReviewTarget(null);
      loadData();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memperbarui status klaim.', 'Failed to update claim status.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const pendingCount = reimbursements.filter((r) => r.status === 'pending').length;

  const reimbStatusBadge = (r: any) => {
    let variant: BadgeProps['variant'] = 'warning';
    let label = tr('Menunggu', 'Pending');
    if (r.status === 'paid') {
      variant = 'info';
      label = tr('Sudah Dibayar', 'Paid');
    } else if (r.status === 'approved' && r.payroll_run_id) {
      variant = 'secondary';
      label = tr('Masuk Payroll', 'In Payroll');
    } else if (r.status === 'approved') {
      variant = 'success';
      label = tr('Disetujui', 'Approved');
    } else if (r.status === 'rejected') {
      variant = 'destructive';
      label = tr('Ditolak', 'Rejected');
    }
    return (
      <div className="flex flex-col gap-0.5">
        <Badge variant={variant} className="w-fit text-[10px]">
          {label}
        </Badge>
        {r.payroll_run_title && <span className="text-[10px] text-muted-foreground">{r.payroll_run_title}</span>}
      </div>
    );
  };

  if (loading) return <PageSkeleton cards={0} rows={6} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            {tr('Klaim Biaya & Pengeluaran (Expense Claims)', 'Expense Claims')}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {tr(
              'Verifikasi persetujuan klaim biaya operasional karyawan, ekspor Claim Sheet Excel resmi, dan gabungkan bukti struk ke PDF.',
              'Verify approval of employee operational expense claims, export the official Excel Claim Sheet, and combine receipt proofs into a PDF.'
            )}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-muted-foreground font-semibold">
            <Filter size={14} />
            <span>{tr('Filter:', 'Filter:')}</span>
          </div>

          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label={tr('Periode Klaim', 'Claim Period')}
            className="w-[155px] h-9 text-xs font-medium"
          />

          <Select
            value={selectedEmployeeId || '__all__'}
            onValueChange={(v) => setSelectedEmployeeId(v === '__all__' ? '' : v)}
          >
            <SelectTrigger className="w-[190px] h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{tr('Semua Karyawan', 'All Employees')}</SelectItem>
              {employees.map((emp) => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.nik})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedStatus} onValueChange={setSelectedStatus}>
            <SelectTrigger className="w-[190px] h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tr('Semua Status', 'All Statuses')}</SelectItem>
              <SelectItem value="pending">{tr('Menunggu Persetujuan', 'Pending Approval')}</SelectItem>
              <SelectItem value="approved">{tr('Disetujui', 'Approved')}</SelectItem>
              <SelectItem value="paid">{tr('Sudah Dibayar', 'Paid')}</SelectItem>
              <SelectItem value="rejected">{tr('Ditolak', 'Rejected')}</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center gap-2 pl-2 border-l border-border">
            <Switch
              id="include-salary-switch"
              checked={includeSalary}
              onCheckedChange={setIncludeSalary}
            />
            <Label htmlFor="include-salary-switch" className="cursor-pointer text-xs">
              {tr('Sertakan Gaji (Klaim UNPAID)', 'Include Salary (UNPAID Claims)')}
            </Label>
          </div>

          {pendingCount > 0 && (
            <Badge variant="warning" className="ml-auto text-[11px]">
              {pendingCount} {tr('klaim menunggu verifikasi', 'claims awaiting verification')}
            </Badge>
          )}
        </CardContent>
      </Card>

      {/* Reimbursements DataTable */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <DataTable
            data={reimbursements}
            getRowKey={(r) => r.id}
            searchPlaceholder={tr('Cari karyawan, kategori, atau deskripsi...', 'Search employee, category, or description...')}
            searchText={(r) =>
              `${r.full_name || ''} ${r.nik || ''} ${r.category || ''} ${r.description || ''} ${r.remarks || ''} ${r.cost_centre || ''}`
            }
            emptyMessage={tr('Tidak ada klaim pengeluaran pada filter yang dipilih.', 'No expense claims match the selected filter.')}
            columns={[
              {
                id: 'date',
                header: tr('Tanggal', 'Date'),
                sortValue: (r) => r.expense_date || r.created_at || '',
                cell: (r) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(r.expense_date || r.created_at)}</span>,
              },
              {
                id: 'employee',
                header: tr('Karyawan', 'Employee'),
                sortValue: (r) => r.full_name || '',
                cell: (r) => (
                  <div>
                    <div className="font-semibold text-foreground">{r.full_name}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">{r.nik}</div>
                  </div>
                ),
              },
              {
                id: 'category',
                header: tr('Kategori', 'Category'),
                sortValue: (r) => r.category || '',
                cell: (r) => <Badge variant="secondary">{r.category}</Badge>,
              },
              {
                id: 'description',
                header: tr('Deskripsi', 'Description'),
                cell: (r) => <span className="text-foreground/90 max-w-xs block">{r.description}</span>,
              },
              {
                id: 'amount',
                header: tr('Nominal', 'Amount'),
                sortValue: (r) => Number(r.amount || 0),
                cell: (r) => <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{formatCurrency(r.amount)}</span>,
              },
              {
                id: 'remarks',
                header: tr('Remarks / Ref', 'Remarks / Ref'),
                cell: (r) => (
                  <div className="max-w-xs">
                    {r.remarks && <p className="text-[11px] text-foreground font-medium">"{r.remarks}"</p>}
                    {r.cost_centre && (
                      <p className="text-[10px] text-muted-foreground">
                        {r.cost_centre} {r.project_ref ? `| ${r.project_ref}` : ''}
                      </p>
                    )}
                  </div>
                ),
              },
              {
                id: 'receipt',
                header: tr('Bukti Struk', 'Receipt Proof'),
                cell: (r) =>
                  r.has_receipt && r.receipt_url ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setPreviewPhoto(r.receipt_url)}
                    >
                      <Eye size={12} />
                      <span>{tr('Lihat Struk', 'View Receipt')}</span>
                    </Button>
                  ) : (
                    <span className="text-muted-foreground text-[11px] italic">{tr('Tidak ada struk', 'No receipt')}</span>
                  ),
              },
              {
                id: 'status',
                header: 'Status',
                sortValue: (r) => r.status || '',
                cell: (r) => reimbStatusBadge(r),
              },
              {
                id: 'actions',
                header: tr('Aksi', 'Action'),
                headerClassName: 'text-right',
                className: 'text-right',
                cell: (r) =>
                  r.status === 'pending' ? (
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" className="h-7 px-2.5 text-xs" onClick={() => openReview(r.id, 'approved')}>
                        {tr('Setujui', 'Approve')}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-7 px-2.5 text-xs"
                        onClick={() => openReview(r.id, 'rejected')}
                      >
                        {tr('Tolak', 'Reject')}
                      </Button>
                    </div>
                  ) : r.status === 'approved' ? (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[11px]"
                        onClick={async () => {
                          try {
                            const empName = (r.full_name || 'Staff').replace(/\s+/g, '_');
                            const filename = `Claim_Expenses_${empName}_${selectedMonth || 'All'}.xlsx`;
                            await downloadFile(
                              `/kasbon/claims/export-excel?employee_id=${r.employee_id}&month=${selectedMonth}&status=approved&include_salary=${includeSalary ? 'true' : 'false'}`,
                              filename
                            );
                          } catch (err: any) {
                            toast.error(err.message || tr('Gagal mengunduh Claim Excel.', 'Failed to download Claim Excel.'));
                          }
                        }}
                        title={`${tr('Unduh Claim Sheet Excel', 'Download Claim Sheet Excel')} (${r.full_name})`}
                      >
                        <FileSpreadsheet size={12} />
                        <span>Claim Excel</span>
                      </Button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">-</span>
                  ),
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* Review Note Dialog */}
      <Dialog open={Boolean(reviewTarget)} onOpenChange={(open) => !open && setReviewTarget(null)}>
        <DialogContent className="max-w-md p-0">
          {reviewTarget && (
            <form onSubmit={handleConfirmReview}>
              <DialogHeader>
                <DialogTitle>
                  {reviewTarget.status === 'approved'
                    ? tr('Setujui Klaim Biaya', 'Approve Expense Claim')
                    : tr('Tolak Klaim Biaya', 'Reject Expense Claim')}
                </DialogTitle>
                <DialogDescription>
                  {tr('Tambahkan catatan opsional untuk karyawan.', 'Add an optional note for the employee.')}
                </DialogDescription>
              </DialogHeader>
              <div className="p-6">
                <div className="grid gap-1.5">
                  <Label htmlFor="review-note">
                    {reviewTarget.status === 'approved'
                      ? tr('Catatan Persetujuan (Opsional)', 'Approval Note (Optional)')
                      : tr('Alasan Penolakan (Opsional)', 'Rejection Reason (Optional)')}
                  </Label>
                  <Textarea
                    id="review-note"
                    rows={3}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder={tr('Tulis catatan...', 'Write a note...')}
                  />
                </div>
              </div>
              <DialogFooter className="bg-muted/30">
                <Button type="button" variant="outline" onClick={() => setReviewTarget(null)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button
                  type="submit"
                  variant={reviewTarget.status === 'rejected' ? 'destructive' : 'default'}
                  disabled={submittingReview}
                >
                  {reviewTarget.status === 'approved' ? tr('Setujui', 'Approve') : tr('Tolak', 'Reject')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Receipt Image Preview Dialog */}
      <Dialog open={Boolean(previewPhoto)} onOpenChange={(open) => !open && setPreviewPhoto(null)}>
        <DialogContent className="max-w-lg p-0">
          <DialogHeader>
            <DialogTitle>{tr('Bukti Struk Pembayaran', 'Payment Receipt Proof')}</DialogTitle>
          </DialogHeader>
          {previewPhoto && (
            <div className="p-6">
              <div className="max-h-[65vh] overflow-y-auto flex items-center justify-center rounded-xl border border-border bg-muted/40 p-2">
                <img
                  src={previewPhoto}
                  alt={tr('Bukti Struk', 'Receipt Proof')}
                  className="max-h-[60vh] w-auto object-contain rounded"
                />
              </div>
            </div>
          )}
          <DialogFooter className="bg-muted/30">
            <Button type="button" variant="outline" onClick={() => setPreviewPhoto(null)}>
              {tr('Tutup', 'Close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
