import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Loader2,
  Paperclip,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE, apiFetch, formatDateIndo, formatRupiah, getLocalMonthString, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { confirmAction } from '@/components/ui/confirm-dialog';

interface PurchaseRequestSummary {
  id: string;
  reference_no: string;
  employee_id: string;
  employee_name?: string;
  employee_nik?: string;
  department_name?: string;
  title: string;
  purpose?: string | null;
  vendor_name?: string | null;
  needed_by_date?: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  total_amount: number;
  status: 'pending' | 'approved' | 'rejected' | 'purchased' | 'cancelled';
  approver_name?: string | null;
  approved_at?: string | null;
  rejection_reason?: string | null;
  purchaser_name?: string | null;
  purchased_at?: string | null;
  purchase_notes?: string | null;
  item_count?: number;
  attachment_count?: number;
  created_at: string;
}

interface PurchaseRequestItem {
  id?: string;
  description: string;
  category: string;
  quantity: string;
  unit_price: string;
  vendor_name: string;
  cost_centre: string;
  project_ref: string;
  remarks: string;
}

interface PurchaseRequestAttachment {
  id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  url: string;
  created_at: string;
}

const ITEM_CATEGORIES = [
  'Furniture & Equipment',
  'IT & Electronics',
  'Office Supplies',
  'Software & Licenses',
  'Maintenance & Repairs',
  'Marketing & Events',
  'Operations',
  'Others',
];

function emptyItem(): PurchaseRequestItem {
  return {
    description: '',
    category: 'Furniture & Equipment',
    quantity: '1',
    unit_price: '',
    vendor_name: '',
    cost_centre: '',
    project_ref: '',
    remarks: '',
  };
}

function lineAmount(item: PurchaseRequestItem): number {
  const q = Number(item.quantity) || 0;
  const p = Number(item.unit_price) || 0;
  return Math.max(0, Math.round(q * p * 100) / 100);
}

async function downloadAuthenticatedFile(apiPath: string, fallbackName: string) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${apiPath}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error((errBody as any)?.error || `Download gagal (${res.status})`);
  }
  const blob = await res.blob();
  const cd = res.headers.get('Content-Disposition') || '';
  const match = cd.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const PurchaseRequestsPage: React.FC = () => {
  const { user } = useAuth();
  const { tr } = useLanguage();

  const canReview = ['owner_admin', 'finance', 'manager'].includes(user?.role || '');
  const canMarkPurchased = ['owner_admin', 'finance'].includes(user?.role || '');

  const [requests, setRequests] = useState<PurchaseRequestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>(getLocalMonthString());
  const [search, setSearch] = useState('');
  const [exportingMonth, setExportingMonth] = useState(false);

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<PurchaseRequestSummary['status']>('pending');
  const [editingPurchaseNotes, setEditingPurchaseNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [neededByDate, setNeededByDate] = useState('');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');
  const [purpose, setPurpose] = useState('');
  const [items, setItems] = useState<PurchaseRequestItem[]>([emptyItem()]);

  // Detail modal state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<{
    request: PurchaseRequestSummary;
    items: any[];
    attachments: PurchaseRequestAttachment[];
  } | null>(null);
  const [uploadingAtt, setUploadingAtt] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Reject / Mark-purchased prompt modal
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purchaseNotes, setPurchaseNotes] = useState('');

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (monthFilter) params.set('month', monthFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await apiFetch<{ requests: PurchaseRequestSummary[] }>(
        `/purchase-requests?${params.toString()}`
      );
      setRequests(res.requests || []);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memuat permintaan pembelian.', 'Failed to load purchase requests.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, monthFilter, search, tr]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const openDetail = async (id: string) => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const res = await apiFetch<{
        request: PurchaseRequestSummary;
        items: any[];
        attachments: PurchaseRequestAttachment[];
      }>(`/purchase-requests/${id}`);
      setDetail(res);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memuat detail.', 'Failed to load detail.'));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setEditingStatus('pending');
    setEditingPurchaseNotes('');
    setTitle('');
    setVendorName('');
    setNeededByDate('');
    setPriority('normal');
    setPurpose('');
    setItems([emptyItem()]);
    setFormOpen(true);
  };

  const populateEditForm = (req: PurchaseRequestSummary, reqItems: any[]) => {
    setEditingId(req.id);
    setEditingStatus(req.status || 'pending');
    setEditingPurchaseNotes(req.purchase_notes || '');
    setTitle(req.title || '');
    setVendorName(req.vendor_name || '');
    setNeededByDate(req.needed_by_date || '');
    setPriority(req.priority || 'normal');
    setPurpose(req.purpose || '');
    setItems(
      reqItems.length > 0
        ? reqItems.map((it) => ({
            id: it.id,
            description: it.description || '',
            category: it.category || 'Furniture & Equipment',
            quantity: String(it.quantity ?? 1),
            unit_price: String(it.unit_price ?? 0),
            vendor_name: it.vendor_name || '',
            cost_centre: it.cost_centre || '',
            project_ref: it.project_ref || '',
            remarks: it.remarks || '',
          }))
        : [emptyItem()]
    );
    setDetailOpen(false);
    setFormOpen(true);
  };

  const openEditModal = () => {
    if (!detail) return;
    populateEditForm(detail.request, detail.items);
  };

  const openEditById = async (id: string) => {
    try {
      const res = await apiFetch<{
        request: PurchaseRequestSummary;
        items: any[];
      }>(`/purchase-requests/${id}`);
      populateEditForm(res.request, res.items || []);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal membuka form edit.', 'Failed to open edit form.'));
    }
  };

  const canEditRequest = (req: PurchaseRequestSummary) => {
    if (canMarkPurchased) return req.status !== 'cancelled';
    return ['pending', 'rejected'].includes(req.status);
  };

  const formGrandTotal = useMemo(
    () => items.reduce((sum, it) => sum + lineAmount(it), 0),
    [items]
  );

  const updateItem = (idx: number, field: keyof PurchaseRequestItem, value: string) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error(tr('Judul permintaan wajib diisi.', 'Request title is required.'));
      return;
    }
    const cleanedItems = items.map((it) => ({
      description: it.description.trim(),
      category: it.category,
      quantity: Number(it.quantity) || 0,
      unit_price: Number(it.unit_price) || 0,
      amount: lineAmount(it),
      vendor_name: it.vendor_name.trim(),
      cost_centre: it.cost_centre.trim(),
      project_ref: it.project_ref.trim(),
      remarks: it.remarks.trim(),
    }));

    if (cleanedItems.some((it) => !it.description || it.amount <= 0)) {
      toast.error(
        tr(
          'Pastikan setiap item memiliki deskripsi, jumlah, dan harga yang valid.',
          'Make sure every item has a description, quantity, and valid price.'
        )
      );
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        title: title.trim(),
        vendor_name: vendorName.trim(),
        needed_by_date: neededByDate || null,
        priority,
        purpose: purpose.trim(),
        items: cleanedItems,
      };
      if (editingId && canMarkPurchased) {
        payload.status = editingStatus;
        payload.purchase_notes = editingPurchaseNotes.trim();
      }
      if (editingId) {
        await apiFetch(`/purchase-requests/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(tr('Permintaan pembelian diperbarui.', 'Purchase request updated.'));
      } else {
        await apiFetch('/purchase-requests', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(tr('Permintaan pembelian berhasil diajukan.', 'Purchase request submitted.'));
      }
      setFormOpen(false);
      fetchRequests();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menyimpan permintaan.', 'Failed to save request.'));
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    if (!detail) return;
    setActionBusy(true);
    try {
      await apiFetch(`/purchase-requests/${detail.request.id}/approve`, { method: 'POST' });
      toast.success(tr('Permintaan pembelian disetujui.', 'Purchase request approved.'));
      await openDetail(detail.request.id);
      fetchRequests();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menyetujui.', 'Failed to approve.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async () => {
    if (!detail) return;
    setActionBusy(true);
    try {
      await apiFetch(`/purchase-requests/${detail.request.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      toast.success(tr('Permintaan pembelian ditolak.', 'Purchase request rejected.'));
      setRejectOpen(false);
      setRejectReason('');
      await openDetail(detail.request.id);
      fetchRequests();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menolak.', 'Failed to reject.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkPurchased = async () => {
    if (!detail) return;
    setActionBusy(true);
    try {
      await apiFetch(`/purchase-requests/${detail.request.id}/mark-purchased`, {
        method: 'POST',
        body: JSON.stringify({ notes: purchaseNotes.trim() }),
      });
      toast.success(tr('Ditandai sudah dibeli.', 'Marked as purchased.'));
      setPurchaseOpen(false);
      setPurchaseNotes('');
      await openDetail(detail.request.id);
      fetchRequests();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memperbarui status.', 'Failed to update status.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleDelete = async (req: PurchaseRequestSummary) => {
    const ok = await confirmAction({
      title: tr('Hapus Permintaan Pembelian?', 'Delete Purchase Request?'),
      description: tr(
        `Permintaan ${req.reference_no} (${req.title}) akan dihapus permanen.`,
        `Request ${req.reference_no} (${req.title}) will be permanently deleted.`
      ),
      confirmLabel: tr('Hapus', 'Delete'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/purchase-requests/${req.id}`, { method: 'DELETE' });
      toast.success(tr('Permintaan pembelian dihapus.', 'Purchase request deleted.'));
      setDetailOpen(false);
      setDetail(null);
      fetchRequests();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menghapus.', 'Failed to delete.'));
    }
  };

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !detail) return;
    e.target.value = '';
    setUploadingAtt(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const token = getToken();
      const res = await fetch(`${API_BASE}/purchase-requests/${detail.request.id}/attachments`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).error || 'Upload gagal');
      toast.success(tr('Lampiran penawaran berhasil diunggah.', 'Quote attachment uploaded.'));
      await openDetail(detail.request.id);
      fetchRequests();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mengunggah lampiran.', 'Failed to upload attachment.'));
    } finally {
      setUploadingAtt(false);
    }
  };

  const handleDeleteAttachment = async (attId: string) => {
    if (!detail) return;
    try {
      await apiFetch(`/purchase-requests/${detail.request.id}/attachments/${attId}`, {
        method: 'DELETE',
      });
      toast.success(tr('Lampiran dihapus.', 'Attachment deleted.'));
      await openDetail(detail.request.id);
      fetchRequests();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menghapus lampiran.', 'Failed to delete attachment.'));
    }
  };

  const handleExportSingle = async (req: PurchaseRequestSummary) => {
    try {
      await downloadAuthenticatedFile(
        `/purchase-requests/${req.id}/export-excel`,
        `Purchase_Request_${req.reference_no}.xlsx`
      );
      toast.success(tr('Excel permintaan pembelian diunduh.', 'Purchase request Excel downloaded.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mengunduh Excel.', 'Failed to download Excel.'));
    }
  };

  const handleExportMonthly = async () => {
    setExportingMonth(true);
    try {
      const params = new URLSearchParams();
      if (monthFilter) params.set('month', monthFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      await downloadAuthenticatedFile(
        `/purchase-requests/export-excel?${params.toString()}`,
        `Purchase_Requests_${monthFilter || 'All'}.xlsx`
      );
      toast.success(tr('Rekap Excel berhasil diunduh.', 'Excel summary downloaded.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mengunduh Excel.', 'Failed to download Excel.'));
    } finally {
      setExportingMonth(false);
    }
  };

  const stats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let purchased = 0;
    let activeTotal = 0;
    for (const r of requests) {
      if (r.status === 'pending') {
        pending++;
        activeTotal += Number(r.total_amount || 0);
      } else if (r.status === 'approved') {
        approved++;
        activeTotal += Number(r.total_amount || 0);
      } else if (r.status === 'purchased') {
        purchased++;
        activeTotal += Number(r.total_amount || 0);
      }
    }
    return { pending, approved, purchased, activeTotal };
  }, [requests]);

  const statusBadge = (status: PurchaseRequestSummary['status']) => {
    switch (status) {
      case 'pending':
        return <Badge variant="warning">{tr('Menunggu', 'Pending')}</Badge>;
      case 'approved':
        return <Badge variant="success">{tr('Disetujui', 'Approved')}</Badge>;
      case 'purchased':
        return <Badge variant="info">{tr('Sudah Dibeli', 'Purchased')}</Badge>;
      case 'rejected':
        return <Badge variant="destructive">{tr('Ditolak', 'Rejected')}</Badge>;
      case 'cancelled':
        return <Badge variant="outline" className="text-muted-foreground">{tr('Dibatalkan', 'Cancelled')}</Badge>;
    }
  };

  const priorityBadge = (p: PurchaseRequestSummary['priority']) => {
    switch (p) {
      case 'urgent':
        return <Badge variant="destructive" className="text-[10px]">{tr('Mendesak', 'Urgent')}</Badge>;
      case 'high':
        return (
          <Badge
            variant="secondary"
            className="border-orange-200/80 bg-orange-100 text-orange-900 dark:border-orange-500/30 dark:bg-orange-500/20 dark:text-orange-200 text-[10px]"
          >
            {tr('Tinggi', 'High')}
          </Badge>
        );
      case 'low':
        return <Badge variant="outline" className="text-muted-foreground text-[10px]">{tr('Rendah', 'Low')}</Badge>;
      default:
        return <Badge variant="outline" className="text-[10px]">{tr('Normal', 'Normal')}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {tr('Permintaan Pembelian (PR)', 'Purchase Requests')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {tr(
              'Ajukan persetujuan pembelian barang atau jasa sebelum dibeli, lalu ekspor ke format Excel.',
              'Request pre-purchase approval for furniture, equipment, or services and export using the Claim Excel template.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleExportMonthly} disabled={exportingMonth}>
            {exportingMonth ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
            <span>{tr('Ekspor Excel', 'Export Excel')}</span>
          </Button>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            <span>{tr('Buat Permintaan', 'New Request')}</span>
          </Button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">{tr('Menunggu Persetujuan', 'Pending Approval')}</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{stats.pending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">{tr('Disetujui (Siap Dibeli)', 'Approved (Ready to Buy)')}</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.approved}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">{tr('Sudah Dibeli', 'Purchased')}</p>
            <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.purchased}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">{tr('Total Nilai Aktif', 'Total Active Value')}</p>
            <p className="mt-1 text-xl font-bold text-foreground">{formatRupiah(stats.activeTotal)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr('Cari nomor PR, judul, vendor, atau pemohon...', 'Search PR number, title, vendor, or requester...')}
            className="pl-9"
          />
        </div>
        <Input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="w-full sm:w-44"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tr('Semua Status', 'All Statuses')}</SelectItem>
            <SelectItem value="pending">{tr('Menunggu', 'Pending')}</SelectItem>
            <SelectItem value="approved">{tr('Disetujui', 'Approved')}</SelectItem>
            <SelectItem value="purchased">{tr('Sudah Dibeli', 'Purchased')}</SelectItem>
            <SelectItem value="rejected">{tr('Ditolak', 'Rejected')}</SelectItem>
            <SelectItem value="cancelled">{tr('Dibatalkan', 'Cancelled')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              <span>{tr('Memuat...', 'Loading...')}</span>
            </div>
          ) : requests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <ShoppingCart className="mb-3 h-10 w-10 text-muted-foreground/50" />
              <p className="text-sm font-medium text-foreground">
                {tr('Belum ada permintaan pembelian', 'No purchase requests yet')}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {tr(
                  'Buat permintaan pembelian baru untuk persetujuan pengadaan barang atau jasa.',
                  'Create a new purchase request to get pre-spend approval before buying.'
                )}
              </p>
              <Button size="sm" onClick={openCreateModal} className="mt-4">
                <Plus className="h-4 w-4" />
                <span>{tr('Buat Permintaan', 'New Request')}</span>
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr('No. PR', 'PR No.')}</TableHead>
                  <TableHead>{tr('Kebutuhan & Vendor', 'Request & Vendor')}</TableHead>
                  <TableHead>{tr('Pemohon', 'Requester')}</TableHead>
                  <TableHead>{tr('Target Tanggal', 'Needed By')}</TableHead>
                  <TableHead>{tr('Prioritas', 'Priority')}</TableHead>
                  <TableHead className="text-right">{tr('Estimasi Total', 'Est. Total')}</TableHead>
                  <TableHead>{tr('Status', 'Status')}</TableHead>
                  <TableHead className="text-right">{tr('Aksi', 'Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((r) => (
                  <TableRow key={r.id} className="cursor-pointer" onClick={() => openDetail(r.id)}>
                    <TableCell className="font-mono text-xs font-semibold text-foreground">
                      {r.reference_no}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{r.title}</div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {r.vendor_name && <span>{r.vendor_name}</span>}
                        <span>• {r.item_count || 0} {tr('item', 'items')}</span>
                        {(r.attachment_count || 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <Paperclip className="h-3 w-3" /> {r.attachment_count}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm text-foreground">{r.employee_name || '-'}</div>
                      {r.department_name && <div className="text-xs text-muted-foreground">{r.department_name}</div>}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {r.needed_by_date ? formatDateIndo(r.needed_by_date) : '-'}
                    </TableCell>
                    <TableCell>{priorityBadge(r.priority)}</TableCell>
                    <TableCell className="text-right font-semibold text-foreground">
                      {formatRupiah(r.total_amount)}
                    </TableCell>
                    <TableCell>{statusBadge(r.status)}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title={tr('Unduh Excel', 'Download Excel')}
                          onClick={() => handleExportSingle(r)}
                        >
                          <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        </Button>
                        {canEditRequest(r) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={tr('Edit', 'Edit')}
                            onClick={() => openEditById(r.id)}
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title={tr('Detail', 'View Details')}
                          onClick={() => openDetail(r.id)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl p-0">
          <DialogHeader>
            <DialogTitle>
              {editingId
                ? tr('Edit Permintaan Pembelian', 'Edit Purchase Request')
                : tr('Permintaan Pembelian Baru', 'New Purchase Request')}
            </DialogTitle>
            <DialogDescription>
              {tr(
                'Rinci barang atau jasa yang ingin dibeli beserta estimasi harganya untuk persetujuan.',
                'List the items or services you plan to buy with estimated prices for pre-purchase approval.'
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="pr-title">
                    {tr('Judul Permintaan', 'Request Title')} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="pr-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={tr('Contoh: Pembelian Kursi & Meja Ruang Rapat', 'e.g. Meeting Room Chairs & Desks')}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pr-vendor">{tr('Vendor / Toko Utama (Opsional)', 'Primary Vendor / Supplier (Optional)')}</Label>
                  <Input
                    id="pr-vendor"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    placeholder={tr('Contoh: IKEA / Informa / Tokopedia', 'e.g. IKEA / Supplier Name')}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="pr-date">{tr('Target Tanggal', 'Needed By')}</Label>
                    <Input
                      id="pr-date"
                      type="date"
                      value={neededByDate}
                      onChange={(e) => setNeededByDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{tr('Prioritas', 'Priority')}</Label>
                    <Select value={priority} onValueChange={(v) => setPriority(v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">{tr('Rendah', 'Low')}</SelectItem>
                        <SelectItem value="normal">{tr('Normal', 'Normal')}</SelectItem>
                        <SelectItem value="high">{tr('Tinggi', 'High')}</SelectItem>
                        <SelectItem value="urgent">{tr('Mendesak', 'Urgent')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {editingId && canMarkPurchased && (
                  <>
                    <div className="space-y-1.5">
                      <Label>{tr('Status Permintaan', 'Request Status')}</Label>
                      <Select value={editingStatus} onValueChange={(v) => setEditingStatus(v as any)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">{tr('Menunggu', 'Pending')}</SelectItem>
                          <SelectItem value="approved">{tr('Disetujui', 'Approved')}</SelectItem>
                          <SelectItem value="purchased">{tr('Sudah Dibeli', 'Purchased')}</SelectItem>
                          <SelectItem value="rejected">{tr('Ditolak', 'Rejected')}</SelectItem>
                          <SelectItem value="cancelled">{tr('Dibatalkan', 'Cancelled')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pr-notes">{tr('Catatan Pembelian / No. PO', 'Purchase Notes / PO No.')}</Label>
                      <Input
                        id="pr-notes"
                        value={editingPurchaseNotes}
                        onChange={(e) => setEditingPurchaseNotes(e.target.value)}
                        placeholder={tr('Opsional: nomor PO / invoice', 'Optional: PO / invoice reference')}
                      />
                    </div>
                  </>
                )}

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="pr-purpose">{tr('Alasan / Keperluan', 'Business Purpose / Notes')}</Label>
                  <Textarea
                    id="pr-purpose"
                    rows={2}
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder={tr('Jelaskan mengapa pembelian ini dibutuhkan...', 'Explain why this purchase is needed...')}
                  />
                </div>
              </div>

              {/* Line items */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">
                    {tr('Daftar Item Pembelian', 'Purchase Line Items')} <span className="text-destructive">*</span>
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setItems((prev) => [...prev, emptyItem()])}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{tr('Tambah Item', 'Add Item')}</span>
                  </Button>
                </div>

                <div className="space-y-3">
                  {items.map((it, idx) => (
                    <div key={idx} className="rounded-xl border border-border bg-muted/20 p-4 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">
                          {tr(`Item #${idx + 1}`, `Item #${idx + 1}`)}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-semibold text-foreground">
                            {tr('Subtotal:', 'Subtotal:')} {formatRupiah(lineAmount(it))}
                          </span>
                          {items.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-12">
                        <div className="space-y-1 sm:col-span-7">
                          <Label className="text-xs text-muted-foreground">
                            {tr('Nama Barang / Spesifikasi', 'Item Name / Specs')} <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            value={it.description}
                            onChange={(e) => updateItem(idx, 'description', e.target.value)}
                            placeholder={tr('Contoh: Kursi Kerja Ergonomis Hitam', 'e.g. Ergonomic Office Chair')}
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-5">
                          <Label className="text-xs text-muted-foreground">{tr('Kategori', 'Category')}</Label>
                          <Select value={it.category} onValueChange={(v) => updateItem(idx, 'category', v)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ITEM_CATEGORIES.map((cat) => (
                                <SelectItem key={cat} value={cat}>
                                  {cat}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1 sm:col-span-3">
                          <Label className="text-xs text-muted-foreground">{tr('Jumlah (Qty)', 'Quantity')}</Label>
                          <Input
                            type="number"
                            min="1"
                            step="any"
                            value={it.quantity}
                            onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                            placeholder="1"
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-5">
                          <Label className="text-xs text-muted-foreground">
                            {tr('Harga Satuan', 'Unit Price')} <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            value={it.unit_price}
                            onChange={(e) => updateItem(idx, 'unit_price', e.target.value)}
                            placeholder="0"
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-4">
                          <Label className="text-xs text-muted-foreground">{tr('Total Item', 'Line Total')}</Label>
                          <div className="flex h-9 items-center justify-end rounded-md border border-border bg-muted/40 px-3 text-sm font-semibold text-foreground">
                            {formatRupiah(lineAmount(it))}
                          </div>
                        </div>

                        <div className="space-y-1 sm:col-span-4">
                          <Label className="text-xs text-muted-foreground">{tr('Cost Centre', 'Cost Centre')}</Label>
                          <Input
                            value={it.cost_centre}
                            onChange={(e) => updateItem(idx, 'cost_centre', e.target.value)}
                            placeholder={tr('Opsional', 'Optional')}
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-4">
                          <Label className="text-xs text-muted-foreground">{tr('Ref Proyek / Divisi', 'Project / Dept Ref')}</Label>
                          <Input
                            value={it.project_ref}
                            onChange={(e) => updateItem(idx, 'project_ref', e.target.value)}
                            placeholder={tr('Opsional', 'Optional')}
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-4">
                          <Label className="text-xs text-muted-foreground">{tr('Catatan / Link', 'Remarks / Link')}</Label>
                          <Input
                            value={it.remarks}
                            onChange={(e) => updateItem(idx, 'remarks', e.target.value)}
                            placeholder={tr('Link produk / catatan', 'Product link / note')}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
                  <span className="font-medium text-muted-foreground">
                    {tr('Estimasi Grand Total', 'Estimated Grand Total')} ({items.length} {tr('item', 'items')})
                  </span>
                  <span className="text-lg font-bold text-foreground">{formatRupiah(formGrandTotal)}</span>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {editingId
                    ? editingStatus === 'rejected' && !canMarkPurchased
                      ? tr('Simpan & Ajukan Ulang', 'Save & Resubmit')
                      : tr('Simpan Perubahan', 'Save Changes')
                    : tr('Ajukan Permintaan', 'Submit Request')}
                </span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl p-0">
          {detailLoading || !detail ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              <span>{tr('Memuat detail...', 'Loading details...')}</span>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <DialogHeader className="pr-12">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    {detail.request.reference_no}
                  </span>
                  {statusBadge(detail.request.status)}
                  {priorityBadge(detail.request.priority)}
                </div>
                <DialogTitle className="text-lg">{detail.request.title}</DialogTitle>
                <DialogDescription>
                  {tr('Pemohon:', 'Requester:')} {detail.request.employee_name || '-'}
                  {detail.request.department_name ? ` · ${detail.request.department_name}` : ''}
                  {detail.request.vendor_name ? ` · Vendor: ${detail.request.vendor_name}` : ''}
                  {detail.request.needed_by_date
                    ? ` · ${tr('Target:', 'Needed by:')} ${formatDateIndo(detail.request.needed_by_date)}`
                    : ''}
                </DialogDescription>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {detail.request.purpose && (
                  <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-sm text-foreground">
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">{tr('Alasan / Keperluan', 'Purpose')}</p>
                    <p className="whitespace-pre-wrap">{detail.request.purpose}</p>
                  </div>
                )}

                {detail.request.status === 'rejected' && detail.request.rejection_reason && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
                    <p className="font-semibold">{tr('Alasan Penolakan:', 'Rejection Reason:')}</p>
                    <p>{detail.request.rejection_reason}</p>
                  </div>
                )}

                {detail.request.status === 'purchased' && detail.request.purchase_notes && (
                  <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3.5 text-sm text-blue-700 dark:text-blue-300">
                    <p className="font-semibold">{tr('Catatan Pembelian:', 'Purchase Notes:')}</p>
                    <p>{detail.request.purchase_notes}</p>
                  </div>
                )}

                {/* Items Table */}
                <div className="rounded-xl border border-border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{tr('Deskripsi', 'Description')}</TableHead>
                        <TableHead>{tr('Kategori', 'Category')}</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead className="text-right">{tr('Harga Satuan', 'Unit Price')}</TableHead>
                        <TableHead className="text-right">{tr('Total', 'Amount')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detail.items.map((it) => (
                        <TableRow key={it.id}>
                          <TableCell>
                            <div className="font-medium text-foreground">{it.description}</div>
                            {(it.cost_centre || it.project_ref || it.remarks) && (
                              <div className="text-xs text-muted-foreground">
                                {[it.cost_centre, it.project_ref, it.remarks].filter(Boolean).join(' · ')}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">{it.category}</TableCell>
                          <TableCell className="text-right text-sm">{it.quantity}</TableCell>
                          <TableCell className="text-right text-sm">{formatRupiah(it.unit_price)}</TableCell>
                          <TableCell className="text-right font-semibold">{formatRupiah(it.amount)}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="bg-muted/40">
                        <TableCell colSpan={4} className="text-right font-semibold">
                          {tr('Grand Total', 'Grand Total')}
                        </TableCell>
                        <TableCell className="text-right text-base font-bold">
                          {formatRupiah(detail.request.total_amount)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                {/* Attachments / Quotes */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-semibold">
                      {tr('Lampiran Penawaran / Quotation', 'Vendor Quotes & Attachments')}
                    </Label>
                    <Button asChild type="button" variant="outline" size="sm" disabled={uploadingAtt}>
                      <label className="cursor-pointer">
                        {uploadingAtt ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                        <span>{tr('Unggah Penawaran', 'Upload Quote')}</span>
                        <input
                          type="file"
                          accept=".pdf,image/*,.xlsx,.xls,.csv"
                          onChange={handleUploadAttachment}
                          className="hidden"
                        />
                      </label>
                    </Button>
                  </div>

                  {detail.attachments.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {tr('Belum ada lampiran penawaran.', 'No vendor quotes attached yet.')}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {detail.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs"
                        >
                          <span className="truncate font-medium text-foreground">{att.file_name}</span>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2"
                              onClick={() =>
                                downloadAuthenticatedFile(
                                  `/purchase-requests/${detail.request.id}/attachments/${att.id}`,
                                  att.file_name
                                ).catch((err) => toast.error(err.message))
                              }
                            >
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-destructive"
                              onClick={() => handleDeleteAttachment(att.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Footer */}
              <DialogFooter className="flex-wrap justify-between gap-2 sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleExportSingle(detail.request)}
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{tr('Unduh Excel', 'Download Excel')}</span>
                  </Button>
                  {canEditRequest(detail.request) && (
                    <Button type="button" variant="outline" onClick={openEditModal}>
                      <Edit3 className="h-4 w-4" />
                      <span>
                        {detail.request.status === 'rejected' && !canMarkPurchased
                          ? tr('Edit & Ajukan Ulang', 'Edit & Resubmit')
                          : tr('Edit', 'Edit')}
                      </span>
                    </Button>
                  )}
                  {(canMarkPurchased || ['pending', 'cancelled', 'rejected'].includes(detail.request.status)) && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(detail.request)}
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>{tr('Hapus', 'Delete')}</span>
                    </Button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {detail.request.status === 'pending' && canReview && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        className="text-destructive hover:text-destructive"
                        disabled={actionBusy}
                        onClick={() => setRejectOpen(true)}
                      >
                        <XCircle className="h-4 w-4" />
                        <span>{tr('Tolak', 'Reject')}</span>
                      </Button>
                      <Button type="button" disabled={actionBusy} onClick={handleApprove}>
                        {actionBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                        <span>{tr('Setujui', 'Approve')}</span>
                      </Button>
                    </>
                  )}
                  {detail.request.status === 'approved' && canMarkPurchased && (
                    <Button type="button" disabled={actionBusy} onClick={() => setPurchaseOpen(true)}>
                      <ShoppingBag className="h-4 w-4" />
                      <span>{tr('Tandai Sudah Dibeli', 'Mark Purchased')}</span>
                    </Button>
                  )}
                </div>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Reason Dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>{tr('Tolak Permintaan Pembelian', 'Reject Purchase Request')}</DialogTitle>
            <DialogDescription>
              {tr('Tambahkan alasan penolakan (opsional).', 'Add a reason for rejection (optional).')}
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 py-4">
            <Textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={tr('Contoh: Melebihi anggaran kuartal ini...', 'e.g. Exceeds this quarter budget...')}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)} disabled={actionBusy}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button variant="destructive" onClick={handleReject} disabled={actionBusy}>
              {actionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{tr('Tolak', 'Reject')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mark Purchased Dialog */}
      <Dialog open={purchaseOpen} onOpenChange={setPurchaseOpen}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>{tr('Tandai Sudah Dibeli', 'Mark as Purchased')}</DialogTitle>
            <DialogDescription>
              {tr('Catat nomor invoice / PO atau catatan pembelian (opsional).', 'Record invoice / PO number or purchase notes (optional).')}
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 py-4">
            <Textarea
              rows={3}
              value={purchaseNotes}
              onChange={(e) => setPurchaseNotes(e.target.value)}
              placeholder={tr('Contoh: PO #2026-041, dibeli via Tokopedia...', 'e.g. PO #2026-041, purchased via vendor...')}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPurchaseOpen(false)} disabled={actionBusy}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button onClick={handleMarkPurchased} disabled={actionBusy}>
              {actionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{tr('Konfirmasi', 'Confirm')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
