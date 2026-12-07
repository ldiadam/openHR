import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Laptop, Plus, UserPlus, RotateCcw, Search, Pencil, Trash2, FileDown } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DatePicker } from '@/components/ui/date-picker';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { confirmAction } from '@/components/ui/confirm-dialog';

export const AssetsPage: React.FC = () => {
  const { user } = useAuth();
  const { tr } = useLanguage();
  const isEss = window.location.pathname.startsWith('/app/');
  const canManage = !isEss && (user?.role === 'owner_admin' || user?.role === 'manager');

  const [assets, setAssets] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [assetTag, setAssetTag] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('laptop');
  const [serial, setSerial] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [condition, setCondition] = useState('good');
  const [notes, setNotes] = useState('');

  const [assignTarget, setAssignTarget] = useState<any | null>(null);
  const [assignEmpId, setAssignEmpId] = useState('');

  const [detail, setDetail] = useState<{ asset: any; history: any[] } | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    if (type === 'ok') toast.success(text);
    else toast.error(text);
  };

  const load = async () => {
    setLoading(true);
    try {
      if (canManage) {
        const params = new URLSearchParams();
        if (statusFilter) params.set('status', statusFilter);
        if (search.trim()) params.set('search', search.trim());
        const res = await apiFetch(`/assets?${params.toString()}`);
        setAssets(res.assets || []);
        setEmployees(res.employees || []);
        if (!assignEmpId && res.employees?.[0]?.id) setAssignEmpId(res.employees[0].id);
      } else {
        const res = await apiFetch('/assets/mine');
        setAssets(res.assets || []);
      }
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const kpis = useMemo(() => {
    const total = assets.length;
    const available = assets.filter((a) => a.status === 'available').length;
    const assigned = assets.filter((a) => a.status === 'assigned').length;
    const totalValue = assets.reduce((sum, a) => sum + Number(a.purchase_cost || 0), 0);
    return { total, available, assigned, totalValue };
  }, [assets]);

  const openDetail = async (id: string) => {
    if (!canManage) return;
    try {
      const res = await apiFetch(`/assets/${id}`);
      setDetail(res);
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const downloadHandoverPdf = (asset: any, assignment: any) => {
    const doc = new jsPDF();
    doc.setFontSize(15);
    doc.text('ASSET HANDOVER / ASSIGNMENT RECEIPT', 14, 20);
    doc.setFontSize(10);
    doc.text(`Asset Tag: ${asset.asset_tag}`, 14, 34);
    doc.text(`Asset Name: ${asset.name} (${asset.category})`, 14, 41);
    doc.text(`Serial Number: ${asset.serial_number || '-'}`, 14, 48);
    doc.text(`Employee: ${assignment.employee_name} (${assignment.employee_nik})`, 14, 58);
    doc.text(`Department: ${assignment.department_name || '-'}`, 14, 65);
    doc.text(`Assigned At: ${String(assignment.assigned_at || '').slice(0, 16)}`, 14, 72);
    doc.text(`Condition Out: ${assignment.condition_out || 'good'}`, 14, 79);
    if (assignment.returned_at) {
      doc.text(`Returned At: ${String(assignment.returned_at).slice(0, 16)} (${assignment.condition_in || 'good'})`, 14, 86);
    }
    doc.text('Received By: _______________________', 14, 112);
    doc.text('Authorized By: _____________________', 115, 112);
    doc.save(`Asset_${asset.asset_tag}.pdf`);
  };

  const openNew = () => {
    setEditingId(null);
    setAssetTag('');
    setName('');
    setCategory('laptop');
    setSerial('');
    setPurchaseDate('');
    setPurchaseCost('');
    setCondition('good');
    setNotes('');
    setShowAdd(true);
  };

  const openEdit = (a: any) => {
    setEditingId(a.id);
    setAssetTag(a.asset_tag || '');
    setName(a.name || '');
    setCategory(a.category || 'laptop');
    setSerial(a.serial_number || '');
    setPurchaseDate(a.purchase_date || '');
    setPurchaseCost(String(a.purchase_cost || ''));
    setCondition(a.condition || 'good');
    setNotes(a.notes || '');
    setShowAdd(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        asset_tag: assetTag.trim(),
        name: name.trim(),
        category,
        serial_number: serial.trim(),
        purchase_date: purchaseDate || null,
        purchase_cost: Number(purchaseCost || 0) || 0,
        condition,
        notes: notes.trim(),
      };
      if (editingId) {
        await apiFetch(`/assets/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        flash('ok', tr('Aset diperbarui.', 'Asset updated.'));
      } else {
        await apiFetch('/assets', { method: 'POST', body: JSON.stringify(payload) });
        flash('ok', tr('Aset berhasil ditambahkan.', 'Asset added.'));
      }
      setShowAdd(false);
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleDelete = async (a: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Aset', 'Delete Asset'),
      description: tr(`Hapus aset ${a.asset_tag}?`, `Delete asset ${a.asset_tag}?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/assets/${a.id}`, { method: 'DELETE' });
      flash('ok', tr('Aset dihapus.', 'Asset deleted.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || !assignEmpId) return;
    try {
      await apiFetch(`/assets/${assignTarget.id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ employee_id: assignEmpId }),
      });
      setAssignTarget(null);
      flash('ok', tr('Aset diserahkan ke karyawan.', 'Asset assigned.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleReturn = async (assetId: string) => {
    try {
      await apiFetch(`/assets/${assetId}/return`, { method: 'POST', body: JSON.stringify({ condition_in: 'good' }) });
      flash('ok', tr('Aset dikembalikan ke inventaris.', 'Asset returned.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const statusVariant = (status: string): 'success' | 'info' | 'warning' | 'secondary' => {
    if (status === 'available') return 'success';
    if (status === 'assigned') return 'info';
    if (status === 'maintenance') return 'warning';
    return 'secondary';
  };

  return (
    <EssSubpageShell
      title={tr('Aset Saya', 'My Assets')}
      subtitle={tr('Inventaris & perangkat perusahaan', 'Assigned company inventory')}
      backTo={new URLSearchParams(window.location.search).get('from') === 'profile' ? '/app/profile' : '/app'}
    >
      <div className="mx-auto max-w-6xl space-y-4">
        {!window.location.pathname.startsWith('/app/') && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-lg font-black text-foreground">
                <Laptop size={20} className="text-primary" />
                {canManage ? tr('Aset & Inventaris Perusahaan', 'Company Assets & Inventory') : tr('Aset Saya', 'My Assigned Assets')}
              </h1>
              <p className="text-xs text-muted-foreground">
                {tr('Pelacakan perangkat kerja, nilai aset, riwayat serah-terima, dan tanda terima PDF.', 'Track company equipment, asset value, handover history, and PDF receipts.')}
              </p>
            </div>
            {canManage && (
              <Button type="button" onClick={openNew}>
                <Plus size={15} /> {tr('Tambah Aset', 'Add Asset')}
              </Button>
            )}
          </div>
        )}

        {/* KPI Cards */}
        {canManage && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] font-semibold text-muted-foreground">{tr('Total Aset', 'Total Assets')}</div>
                <div className="mt-1 text-xl font-black text-foreground">{kpis.total}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] font-semibold text-emerald-600">{tr('Tersedia', 'Available')}</div>
                <div className="mt-1 text-xl font-black text-emerald-600">{kpis.available}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] font-semibold text-blue-600">{tr('Dipinjamkan', 'Assigned')}</div>
                <div className="mt-1 text-xl font-black text-blue-600">{kpis.assigned}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] font-semibold text-muted-foreground">{tr('Total Nilai Aset', 'Total Asset Value')}</div>
                <div className="mt-1 text-base font-black text-foreground">Rp {kpis.totalValue.toLocaleString('id-ID')}</div>
              </CardContent>
            </Card>
          </div>
        )}

        {canManage && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load()}
                placeholder={tr('Cari kode aset, nama, serial, atau pemegang...', 'Search tag, name, serial, or holder...')}
                className="pl-9 text-xs"
              />
            </div>
            <Select
              value={statusFilter || '__all__'}
              onValueChange={(v) => setStatusFilter(v === '__all__' ? '' : v)}
            >
              <SelectTrigger className="text-xs font-medium">
                <SelectValue placeholder={tr('Semua Status', 'All Statuses')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">{tr('Semua Status', 'All Statuses')}</SelectItem>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="assigned">Assigned</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {isEss ? (
          <div className="space-y-2.5">
            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardContent className="p-4 space-y-2">
                      <div className="h-4 w-24 rounded-full bg-muted" />
                      <div className="h-4 w-2/3 rounded bg-muted" />
                      <div className="h-3 w-1/2 rounded bg-muted/60" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : assets.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="p-8 text-center text-xs text-muted-foreground">
                  {tr('Belum ada aset yang ditugaskan.', 'No assets assigned to you.')}
                </CardContent>
              </Card>
            ) : (
              assets.map((a) => (
                <Card
                  key={a.id}
                  onClick={() => openDetail(a.id)}
                  className="cursor-pointer transition active:scale-[0.99]"
                >
                  <CardContent className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono text-[11px] font-bold text-foreground">{a.asset_tag}</span>
                        <Badge variant="secondary" className="text-[10px] uppercase">
                          {a.category}
                        </Badge>
                      </div>
                      <Badge variant={statusVariant(a.status)} className="shrink-0 text-[10px] uppercase">
                        {a.status}
                      </Badge>
                    </div>
                    <div className="font-bold text-sm text-foreground">{a.name}</div>
                    <div className="flex items-center justify-between pt-2 border-t border-border text-[11px] text-muted-foreground">
                      <span className="font-mono">SN: {a.serial_number || '-'}</span>
                      <span className="font-semibold text-foreground">{a.holder_name || user?.name}</span>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        ) : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-4">Tag</TableHead>
                    <TableHead className="px-4">{tr('Nama Aset', 'Asset')}</TableHead>
                    <TableHead className="px-4">{tr('Kategori', 'Category')}</TableHead>
                    <TableHead className="px-4">Serial</TableHead>
                    <TableHead className="px-4">{tr('Pemegang', 'Holder')}</TableHead>
                    <TableHead className="px-4">Status</TableHead>
                    {canManage && <TableHead className="px-4 text-right">{tr('Aksi', 'Action')}</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <TableRow key={i} className="animate-pulse">
                        <TableCell colSpan={canManage ? 7 : 6} className="px-4 py-3">
                          <div className="h-4 rounded bg-muted" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : assets.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 7 : 6} className="p-8 text-center text-muted-foreground">
                        {tr('Belum ada data aset.', 'No assets found.')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    assets.map((a) => (
                      <TableRow key={a.id} onClick={() => openDetail(a.id)} className={canManage ? 'cursor-pointer' : ''}>
                        <TableCell className="px-4 font-mono font-semibold text-foreground">{a.asset_tag}</TableCell>
                        <TableCell className="px-4 font-semibold text-foreground">{a.name}</TableCell>
                        <TableCell className="px-4 uppercase text-muted-foreground">{a.category}</TableCell>
                        <TableCell className="px-4 font-mono text-muted-foreground">{a.serial_number || '-'}</TableCell>
                        <TableCell className="px-4">{a.holder_name || (canManage ? '-' : user?.name)}</TableCell>
                        <TableCell className="px-4">
                          <Badge variant={statusVariant(a.status)} className="uppercase text-[10px]">
                            {a.status}
                          </Badge>
                        </TableCell>
                        {canManage && (
                          <TableCell className="px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1.5">
                              <Button type="button" size="sm" variant="outline" className="h-7 w-7 p-0" onClick={() => openEdit(a)} title={tr('Ubah', 'Edit')}>
                                <Pencil size={12} />
                              </Button>
                              <Button type="button" size="sm" variant="outline" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(a)} title={tr('Hapus', 'Delete')}>
                                <Trash2 size={12} />
                              </Button>
                              {a.status === 'available' ? (
                                <Button type="button" size="sm" className="h-7 px-2.5 text-[11px]" onClick={() => setAssignTarget(a)}>
                                  <UserPlus size={12} /> {tr('Serahkan', 'Assign')}
                                </Button>
                              ) : a.status === 'assigned' ? (
                                <Button type="button" size="sm" variant="outline" className="h-7 px-2.5 text-[11px]" onClick={() => handleReturn(a.id)}>
                                  <RotateCcw size={12} /> {tr('Kembalikan', 'Return')}
                                </Button>
                              ) : null}
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Add / Edit Asset Dialog */}
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingId ? tr('Ubah Aset', 'Edit Asset') : tr('Tambah Aset Baru', 'Add Asset')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-4 text-xs">
                <div className="space-y-1">
                  <Label>{tr('Kode Aset *', 'Asset Tag *')}</Label>
                  <Input required value={assetTag} onChange={(e) => setAssetTag(e.target.value)} placeholder="Asset Tag (e.g. AST-LTP-001)" />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Nama Aset *', 'Asset Name *')}</Label>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('Nama Aset (e.g. MacBook Pro 14)', 'Asset Name')} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Kategori', 'Category')}</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="laptop">Laptop</SelectItem>
                        <SelectItem value="phone">Phone</SelectItem>
                        <SelectItem value="access_card">Access Card / Key</SelectItem>
                        <SelectItem value="vehicle">Vehicle</SelectItem>
                        <SelectItem value="tool">Tool / Equipment</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Kondisi', 'Condition')}</Label>
                    <Select value={condition} onValueChange={setCondition}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="good">Good</SelectItem>
                        <SelectItem value="fair">Fair</SelectItem>
                        <SelectItem value="damaged">Damaged</SelectItem>
                        <SelectItem value="retired">Retired</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Tanggal Beli', 'Purchase Date')}</Label>
                    <DatePicker value={purchaseDate} onChange={setPurchaseDate} placeholder={tr('Pilih tanggal', 'Pick date')} />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Harga Beli (Rp)', 'Purchase Cost (Rp)')}</Label>
                    <Input type="number" value={purchaseCost} onChange={(e) => setPurchaseCost(e.target.value)} placeholder="Purchase Cost (Rp)" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>{tr('Nomor Seri', 'Serial Number')}</Label>
                  <Input value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="Serial Number (optional)" />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Catatan', 'Notes')}</Label>
                  <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit">{tr('Simpan', 'Save')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Assign Dialog */}
        <Dialog open={Boolean(assignTarget)} onOpenChange={(open) => !open && setAssignTarget(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {tr('Serahkan Aset', 'Assign Asset')}: {assignTarget?.asset_tag}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAssign}>
              <div className="px-6 py-4 space-y-2 text-xs">
                <Label>{tr('Pilih Karyawan', 'Select Employee')}</Label>
                <Select value={assignEmpId || '__none__'} onValueChange={(v) => setAssignEmpId(v === '__none__' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder={tr('Pilih karyawan...', 'Select employee...')} />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.length === 0 && <SelectItem value="__none__">-</SelectItem>}
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.nik} · {emp.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAssignTarget(null)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit">{tr('Serahkan', 'Assign')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Asset Detail & History Dialog */}
        <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
          <DialogContent className="max-w-xl">
            {detail && (
              <>
                <DialogHeader>
                  <span className="font-mono text-xs font-bold text-muted-foreground">{detail.asset.asset_tag}</span>
                  <DialogTitle>{detail.asset.name}</DialogTitle>
                  <DialogDescription>
                    {detail.asset.category} · Serial: {detail.asset.serial_number || '-'} · Cost: Rp {Number(detail.asset.purchase_cost || 0).toLocaleString('id-ID')}
                  </DialogDescription>
                </DialogHeader>
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-6 py-4 text-xs">
                  <div className="font-bold text-foreground">{tr('Riwayat Penyerahan & Pengembalian', 'Assignment & Return History')}</div>
                  {detail.history.length === 0 ? (
                    <p className="text-muted-foreground">{tr('Belum ada riwayat penyerahan.', 'No assignment history yet.')}</p>
                  ) : (
                    detail.history.map((h) => (
                      <div key={h.id} className="flex items-center justify-between rounded-xl border border-border bg-muted/20 p-3">
                        <div>
                          <div className="font-bold text-foreground">{h.employee_name} ({h.employee_nik})</div>
                          <div className="text-[11px] text-muted-foreground">
                            Out: {String(h.assigned_at || '').slice(0, 10)} ({h.condition_out})
                            {h.returned_at ? ` · Returned: ${String(h.returned_at).slice(0, 10)} (${h.condition_in})` : ' · Active'}
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => downloadHandoverPdf(detail.asset, h)}
                        >
                          <FileDown size={12} /> PDF
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </EssSubpageShell>
  );
};
