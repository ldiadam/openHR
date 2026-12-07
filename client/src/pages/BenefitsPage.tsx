import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { HeartHandshake, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DataTable } from '@/components/ui/data-table';
import { confirmAction } from '@/components/ui/confirm-dialog';

export const BenefitsPage: React.FC = () => {
  const { isOwnerAdmin: rawOwnerAdmin } = useAuth();
  const isEss = window.location.pathname.startsWith('/app/');
  const isOwnerAdmin = rawOwnerAdmin && !isEss;
  const { tr, formatCurrency } = useLanguage();
  const [plans, setPlans] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [levels, setLevels] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Medical');
  const [annualLimit, setAnnualLimit] = useState('5000000');
  const [levelId, setLevelId] = useState('');
  const [description, setDescription] = useState('');

  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };

  const load = async () => {
    try {
      const [pRes, bRes, lRes] = await Promise.all([
        apiFetch('/benefits/plans'),
        apiFetch('/benefits/balances'),
        isOwnerAdmin ? apiFetch('/levels').catch(() => ({ levels: [] })) : Promise.resolve({ levels: [] }),
      ]);
      setPlans(pRes.plans || []);
      setBalances(bRes.balances || []);
      setLevels(lRes.levels || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/benefits/plans', {
        method: 'POST',
        body: JSON.stringify({
          name,
          category,
          annual_limit: Number(annualLimit) || 0,
          level_id: levelId || null,
          description,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowModal(false);
      setName('');
      setDescription('');
      load();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (p: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Plafon Benefit', 'Delete Benefit Plan'),
      description: tr('Hapus plafon benefit ini?', 'Delete this benefit plan?'),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/benefits/plans/${p.id}`, { method: 'DELETE' });
      toast.success(tr('Plafon benefit dihapus.', 'Benefit plan deleted.'));
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <EssSubpageShell
      title={tr('Benefit & Plafon', 'My Benefits')}
      subtitle={tr('Program tunjangan & plafon karyawan', 'Employee benefits & allowances')}
      backTo="/app/profile"
    >
      <div className="space-y-6">
        {!window.location.pathname.startsWith('/app/') && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
                <HeartHandshake size={24} className="text-emerald-600" />
                <span>{tr('Plafon Benefit & Klaim Medis', 'Benefit & Medical Claim Plans')}</span>
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                {tr('Atur batas plafon tahunan klaim medis, kacamata, dan benefit lain per level atau seluruh karyawan.', 'Configure annual medical, optical, and wellness claim allowances by level or company-wide.')}
              </p>
            </div>
            {isOwnerAdmin && (
              <Button type="button" onClick={() => setShowModal(true)}>
                <Plus size={15} /> {tr('Tambah Plafon Benefit', 'Add Benefit Plan')}
              </Button>
            )}
          </div>
        )}

        {balances.length > 0 && (
          <div className={isEss ? 'space-y-2.5' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'}>
            {balances.map((b) => {
              const pct = b.annual_limit > 0 ? Math.min(100, Math.round((b.used_amount / b.annual_limit) * 100)) : 0;
              return (
                <Card key={b.id}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-foreground truncate">{b.name}</span>
                      <Badge variant="success" className="shrink-0 text-[10px]">
                        {b.category}
                      </Badge>
                    </div>
                    <div className="text-lg font-black text-emerald-600 tabular-nums">{formatCurrency(b.remaining_amount)}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {tr('Terpakai', 'Used')}: {formatCurrency(b.used_amount)} / {formatCurrency(b.annual_limit)}
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {isEss ? (
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-foreground px-0.5">{tr('Daftar Plafon Benefit', 'Benefit Plans')}</div>
            {!plans.length ? (
              <Card className="border-dashed">
                <CardContent className="p-8 text-center text-xs text-muted-foreground">
                  {tr('Belum ada plafon benefit.', 'No benefit plans configured yet.')}
                </CardContent>
              </Card>
            ) : (
              plans.map((p) => (
                <Card key={p.id}>
                  <CardContent className="p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-foreground truncate">{p.name}</div>
                        {p.description && <div className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{p.description}</div>}
                      </div>
                      <Badge variant="success" className="shrink-0 font-bold">
                        {formatCurrency(p.annual_limit)}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-border text-[11px] text-muted-foreground">
                      <span className="font-mono font-semibold text-foreground">{p.category}</span>
                      <span>{p.level_name ? `${p.level_code} · ${p.level_name}` : tr('Semua Karyawan', 'All Employees')}</span>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        ) : (
          <Card>
            <CardContent className="p-4 sm:p-5">
              <DataTable
                data={plans}
                getRowKey={(p) => p.id}
                searchPlaceholder={tr('Cari nama plafon atau kategori...', 'Search plan name or category...')}
                searchText={(p) => `${p.name || ''} ${p.category || ''} ${p.description || ''} ${p.level_name || ''}`}
                emptyMessage={tr('Belum ada plafon benefit.', 'No benefit plans configured yet.')}
                columns={[
                  {
                    id: 'name',
                    header: tr('Nama Plafon', 'Plan Name'),
                    sortValue: (p) => p.name || '',
                    cell: (p) => (
                      <div>
                        <div className="font-semibold text-foreground">{p.name}</div>
                        {p.description && <div className="text-[11px] text-muted-foreground">{p.description}</div>}
                      </div>
                    ),
                  },
                  {
                    id: 'category',
                    header: tr('Kategori Klaim', 'Claim Category'),
                    sortValue: (p) => p.category || '',
                    cell: (p) => <Badge variant="secondary" className="font-mono">{p.category}</Badge>,
                  },
                  {
                    id: 'level',
                    header: tr('Target Level', 'Target Level'),
                    cell: (p) => p.level_name ? `${p.level_code} · ${p.level_name}` : tr('Semua Karyawan', 'All Employees'),
                  },
                  {
                    id: 'limit',
                    header: tr('Batas Tahunan', 'Annual Limit'),
                    sortValue: (p) => Number(p.annual_limit || 0),
                    cell: (p) => <span className="font-bold text-emerald-600">{formatCurrency(p.annual_limit)}</span>,
                  },
                  ...(isOwnerAdmin
                    ? [
                        {
                          id: 'actions',
                          header: tr('Aksi', 'Action'),
                          headerClassName: 'text-right',
                          className: 'text-right',
                          cell: (p: any) => (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                              onClick={() => handleDelete(p)}
                            >
                              <Trash2 size={14} />
                            </Button>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            </CardContent>
          </Card>
        )}

        <Dialog open={showModal} onOpenChange={setShowModal}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{tr('Tambah Plafon Benefit', 'New Benefit Plan')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-4 text-xs">
                <div className="space-y-1">
                  <Label>{tr('Nama Plafon *', 'Plan Name *')}</Label>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rawat Jalan / Gigi" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>{tr('Kategori Klaim *', 'Claim Category *')}</Label>
                    <Input required value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Medical / Optical / Dental" />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Batas Tahunan (Rp) *', 'Annual Limit (Rp) *')}</Label>
                    <Input required type="number" min="0" step="100000" value={annualLimit} onChange={(e) => setAnnualLimit(e.target.value)} className="font-bold" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>{tr('Khusus Level (Opsional)', 'Target Level (Optional)')}</Label>
                  <Select value={levelId || '__all__'} onValueChange={(v) => setLevelId(v === '__all__' ? '' : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder={tr('Semua Karyawan', 'All Employees')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">{tr('Semua Karyawan', 'All Employees')}</SelectItem>
                      {levels.map((lv) => (
                        <SelectItem key={lv.id} value={lv.id}>
                          {lv.code} · {lv.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{tr('Keterangan', 'Description')}</Label>
                  <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit">{tr('Simpan', 'Save')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </EssSubpageShell>
  );
};
