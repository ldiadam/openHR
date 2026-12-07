import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCompany } from '../context/CompanyContext';
import { generatePettyCashPdf } from '../utils/pettyCashPdf';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const CATEGORY_MAP: Record<string, string> = {
  transport: 'Transport',
  meals: 'Meals & Catering',
  office_supplies: 'Office Supplies',
  utilities: 'Utilities',
  maintenance: 'Repairs & Maintenance',
  travel: 'Business Travel',
  other: 'Other',
};

const STATUS_MAP: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  pending: { label: 'Awaiting Approval', variant: 'warning' },
  approved: { label: 'Cash Received', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'destructive' },
  cancelled: { label: 'Cancelled', variant: 'secondary' },
  report_submitted: { label: 'Under Review', variant: 'info' },
  report_approved: { label: 'Approved', variant: 'success' },
  report_rejected: { label: 'Sent Back', variant: 'warning' },
};

const isExcelReceipt = (mime?: string, name?: string) => {
  const m = String(mime || '').toLowerCase();
  const n = String(name || '').toLowerCase();
  return (
    m.includes('spreadsheet') ||
    m.includes('excel') ||
    m.includes('csv') ||
    n.endsWith('.xlsx') ||
    n.endsWith('.xls') ||
    n.endsWith('.csv')
  );
};

const isPdfReceipt = (mime?: string, name?: string) => {
  const m = String(mime || '').toLowerCase();
  const n = String(name || '').toLowerCase();
  return m.includes('pdf') || n.endsWith('.pdf');
};

function formatCurrency(amount: number): string {
  return 'Rp ' + (amount || 0).toLocaleString('id-ID');
}

function formatDateEn(dateStr?: string | null): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(dateStr);
  }
}

export const PublicPettyCashVerify: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { companyName, logoUrl } = useCompany();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!id || !token) {
        setError('Missing verification parameters.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/public/petty-cash/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`
        );
        const json = (await res.json()) as any;
        if (!res.ok) {
          throw new Error(json?.error || 'Verification failed.');
        }
        if (active) setData(json);
      } catch (err: any) {
        if (active) setError(err?.message || 'Verification failed.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id, token]);

  const handleDownloadPdf = async () => {
    if (!data?.request) return;
    setDownloadingPdf(true);
    try {
      await generatePettyCashPdf({
        companyName: companyName || 'openHR',
        logoUrl,
        referenceNo: data.request.reference_no || data.request.id,
        purpose: data.request.purpose || 'Petty Cash',
        departmentName: data.request.department_name || '-',
        employeeName: data.request.full_name || '-',
        employeeNik: data.request.nik || '-',
        approverName: data.request.approver_name || '-',
        reviewerName: data.request.reviewer_name || '-',
        status: data.request.status,
        createdAt: data.request.created_at,
        disbursedAmount: Number(data.totals?.disbursed_amount ?? 0),
        totalRealized: Number(data.totals?.total_realized ?? 0),
        variance: Number(data.totals?.variance ?? 0),
        expenses: data.expenses || [],
        verifyUrl: window.location.href,
      });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to generate PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4 text-xs text-muted-foreground">
        Verifying petty cash report...
      </div>
    );
  }

  if (error || !data?.request) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md rounded-2xl border-rose-500/30 shadow-sm">
          <CardContent className="p-6 text-center">
            <AlertCircle size={32} className="mx-auto mb-3 text-rose-500" />
            <h1 className="text-sm font-bold text-foreground">Verification Failed</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {error || 'This petty cash report could not be verified.'}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const req = data.request;
  const totals = data.totals;
  const expenses = data.expenses || [];
  const statusInfo = STATUS_MAP[req.status] || {
    label: req.status,
    variant: 'secondary' as const,
  };

  return (
    <div className="min-h-screen bg-muted/30 px-3 py-6 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-4">
        {/* Verified Header Card */}
        <Card className="rounded-2xl border-emerald-500/30 shadow-xs">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="flex items-center gap-3">
                {logoUrl && (
                  <img
                    src={logoUrl}
                    alt={companyName}
                    className="h-9 max-w-[120px] object-contain"
                  />
                )}
                <div>
                  <Badge variant="success" className="gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                    <ShieldCheck size={13} />
                    Verified Authentic Document
                  </Badge>
                  <h1 className="mt-1 text-base font-black text-foreground">
                    {companyName || 'openHR'} — Petty Cash Report
                  </h1>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
                className="rounded-xl"
              >
                <FileDown size={14} />
                {downloadingPdf ? 'Preparing PDF...' : 'Download PDF'}
              </Button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">Reference No.</p>
                <p className="mt-0.5 font-mono font-bold text-foreground">
                  {req.reference_no || req.id}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">Applicant</p>
                <p className="mt-0.5 font-bold text-foreground">{req.full_name}</p>
                <p className="text-[10px] text-muted-foreground">ID: {req.nik || '-'}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">Department</p>
                <p className="mt-0.5 font-semibold text-foreground">{req.department_name || '-'}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">Status</p>
                <Badge variant={statusInfo.variant} className="mt-1 gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold">
                  <CheckCircle2 size={10} />
                  {statusInfo.label}
                </Badge>
              </div>
            </div>

            <div className="mt-3 rounded-xl bg-muted/40 p-3 text-xs">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Purpose: </span>
              <span className="font-medium text-foreground">{req.purpose}</span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <p className="text-[9px] font-bold uppercase text-muted-foreground">Cash Received</p>
                <p className="mt-0.5 text-sm font-black text-foreground">
                  {formatCurrency(totals.disbursed_amount)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <p className="text-[9px] font-bold uppercase text-muted-foreground">Total Realized</p>
                <p className="mt-0.5 text-sm font-black text-rose-600 dark:text-rose-400">
                  {formatCurrency(totals.total_realized)}
                </p>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  totals.variance >= 0
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : 'border-rose-500/30 bg-rose-500/10'
                }`}
              >
                <p className="text-[9px] font-bold uppercase text-muted-foreground">
                  {totals.variance >= 0 ? 'Remaining Balance' : 'Deficit'}
                </p>
                <p
                  className={`mt-0.5 text-sm font-black ${
                    totals.variance >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatCurrency(Math.abs(totals.variance))}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Expense Breakdown Table */}
        <Card className="overflow-hidden rounded-2xl shadow-xs">
          <CardHeader className="border-b border-border px-4 py-3">
            <CardTitle className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Expense Breakdown ({expenses.length} items)
            </CardTitle>
          </CardHeader>

          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4 py-2.5 text-[10px] font-bold">Date</TableHead>
                  <TableHead className="px-3 py-2.5 text-[10px] font-bold">Category</TableHead>
                  <TableHead className="px-3 py-2.5 text-[10px] font-bold">Description</TableHead>
                  <TableHead className="px-3 py-2.5 text-right text-[10px] font-bold">Amount</TableHead>
                  <TableHead className="px-4 py-2.5 text-right text-[10px] font-bold">Receipts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                      No expenses recorded.
                    </TableCell>
                  </TableRow>
                ) : (
                  expenses.map((exp: any) => (
                    <TableRow key={exp.id}>
                      <TableCell className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {formatDateEn(exp.expense_date)}
                      </TableCell>
                      <TableCell className="px-3 py-2.5 text-foreground">
                        {CATEGORY_MAP[exp.category] || exp.category}
                      </TableCell>
                      <TableCell className="px-3 py-2.5 text-foreground">
                        <div className="font-medium">{exp.description}</div>
                        {exp.vendor && (
                          <div className="text-[10px] text-muted-foreground">{exp.vendor}</div>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-3 py-2.5 text-right font-bold text-foreground">
                        {formatCurrency(Number(exp.amount))}
                      </TableCell>
                      <TableCell className="px-4 py-2.5">
                        <div className="flex flex-wrap justify-end gap-1">
                          {(exp.receipts || []).length === 0 ? (
                            <span className="text-[10px] text-muted-foreground">None</span>
                          ) : (
                            exp.receipts.map((receipt: any) => (
                              <Button
                                key={receipt.id}
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={() => {
                                  if (
                                    isPdfReceipt(receipt.mime_type, receipt.file_name) ||
                                    isExcelReceipt(receipt.mime_type, receipt.file_name)
                                  ) {
                                    window.open(receipt.url, '_blank');
                                  } else {
                                    setPreviewUrl(receipt.url);
                                  }
                                }}
                                className="h-9 w-9 overflow-hidden rounded-lg bg-muted/40 p-0 hover:border-primary"
                                title={receipt.file_name}
                              >
                                {isPdfReceipt(receipt.mime_type, receipt.file_name) ? (
                                  <FileText size={14} className="text-rose-500" />
                                ) : isExcelReceipt(receipt.mime_type, receipt.file_name) ? (
                                  <FileSpreadsheet size={14} className="text-emerald-600" />
                                ) : (
                                  <img
                                    src={receipt.url}
                                    alt={receipt.file_name}
                                    loading="lazy"
                                    className="h-full w-full object-cover"
                                  />
                                )}
                              </Button>
                            ))
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Approvals Footer */}
        <Card className="rounded-2xl shadow-xs">
          <CardContent className="grid grid-cols-1 gap-3 p-4 text-xs sm:grid-cols-3">
            <div>
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Prepared By</p>
              <p className="mt-0.5 font-bold text-foreground">{req.full_name}</p>
              <p className="text-[10px] text-muted-foreground">{formatDateEn(req.created_at)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Checked By</p>
              <p className="mt-0.5 font-bold text-foreground">{req.approver_name || '-'}</p>
              <p className="text-[10px] text-muted-foreground">{formatDateEn(req.approved_at)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Approved By</p>
              <p className="mt-0.5 font-bold text-foreground">{req.reviewer_name || '-'}</p>
              <p className="text-[10px] text-muted-foreground">{formatDateEn(req.report_reviewed_at)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={Boolean(previewUrl)} onOpenChange={(open) => { if (!open) setPreviewUrl(null); }}>
        <DialogContent className="max-w-lg p-0">
          <DialogHeader className="px-4 py-3">
            <DialogTitle className="text-xs font-bold uppercase">Receipt Preview</DialogTitle>
          </DialogHeader>
          <div className="p-4">
            <div className="flex max-h-[70vh] items-center justify-center overflow-y-auto rounded-xl bg-slate-950 p-2">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Receipt"
                  className="max-h-[65vh] w-auto rounded object-contain"
                />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
