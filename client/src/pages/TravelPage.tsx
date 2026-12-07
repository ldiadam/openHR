import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Plane, Plus, Check, X, Receipt, Calendar } from 'lucide-react';
import { apiFetch, getLocalDateString } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { PageSkeleton } from '../components/Skeleton';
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
import { DataTable } from '@/components/ui/data-table';

export const TravelPage: React.FC = () => {
  const { isOwnerAdmin, isManager, isFinance } = useAuth();
  const { tr } = useLanguage();
  const isEss = window.location.pathname.startsWith('/app/');
  const canManage = !isEss && (isOwnerAdmin || isManager || isFinance);

  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);

  const [destination, setDestination] = useState('');
  const [purpose, setPurpose] = useState('');
  const [departureDate, setDepartureDate] = useState(getLocalDateString());
  const [returnDate, setReturnDate] = useState(getLocalDateString());
  const [perDiemRate, setPerDiemRate] = useState('250000');
  const [estimatedBudget, setEstimatedBudget] = useState('1500000');

  // Expense drawer modal
  const [activeTravel, setActiveTravel] = useState<any>(null);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [expCategory, setExpCategory] = useState('transport');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(getLocalDateString());

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/travel');
      setRequests(res.requests || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/travel', {
        method: 'POST',
        body: JSON.stringify({
          destination,
          purpose,
          departure_date: departureDate,
          return_date: returnDate,
          per_diem_rate: Number(perDiemRate || 0),
          estimated_budget: Number(estimatedBudget || 0),
        }),
      });
      toast.success(tr('Pengajuan SPPD berhasil dikirim.', 'Travel request submitted.'));
      setShowNew(false);
      setDestination('');
      setPurpose('');
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const reviewTravel = async (id: string, status: 'approved' | 'rejected' | 'settled') => {
    try {
      await apiFetch(`/travel/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      toast.success(tr('Status SPPD diperbarui.', 'Travel status updated.'));
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const openExpenses = async (trv: any) => {
    setActiveTravel(trv);
    try {
      const res = await apiFetch(`/travel/${trv.id}/expenses`);
      const list = res.expenses || [];
      setExpenses(list);
      const total = list.reduce((sum: number, item: any) => sum + Number(item.amount || 0), 0);
      setRequests((prev) => prev.map((r) => (r.id === trv.id ? { ...r, total_expenses: total } : r)));
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTravel) return;
    try {
      await apiFetch(`/travel/${activeTravel.id}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          category: expCategory,
          description: expDesc,
          amount: Number(expAmount || 0),
          expense_date: expDate,
        }),
      });
      toast.success(tr('Biaya ditambahkan.', 'Expense added.'));
      setExpDesc('');
      setExpAmount('');
      await openExpenses(activeTravel);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const statusVariant = (status: string): 'success' | 'destructive' | 'warning' => {
    if (status === 'settled' || status === 'approved') return 'success';
    if (status === 'rejected') return 'destructive';
    return 'warning';
  };

  return (
    <EssSubpageShell
      title={tr('Perjalanan Dinas (SPPD)', 'Business Travel (SPPD)')}
      fab={{ onClick: () => setShowNew(true), label: tr('Ajukan', 'New') }}
    >
      {loading && requests.length === 0 ? (
        <PageSkeleton />
      ) : (
        <div className="max-w-6xl mx-auto space-y-6 pb-20 md:pb-8">
          {!isEss && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                  <Plane className="text-cyan-600" size={24} />
                  {tr('Perjalanan Dinas (SPPD & Per Diem)', 'Business Travel & SPPD')}
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {tr(
                    'Ajukan Surat Perintah Perjalanan Dinas (SPPD), estimasi uang saku harian (per diem), dan realisasi biaya.',
                    'Submit official travel requests (SPPD), per diem allowances, and trip expense settlements.'
                  )}
                </p>
              </div>
              <Button type="button" onClick={() => setShowNew(true)}>
                <Plus size={15} />
                {tr('Ajukan SPPD', 'New Travel Request')}
              </Button>
            </div>
          )}

          {isEss ? (
            <div className="space-y-3">
              {/* Native Mobile Summary KPI */}
              <div className="grid grid-cols-2 gap-2.5">
                <Card>
                  <CardContent className="p-3.5 text-center">
                    <div className="text-lg font-black text-foreground">{requests.length}</div>
                    <div className="text-[11px] text-muted-foreground">{tr('Total SPPD', 'Total Trips')}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3.5 text-center">
                    <div className="text-sm font-black text-cyan-600 truncate">
                      Rp {requests.reduce((acc, r) => acc + Number(r.per_diem_total || 0) + Number(r.estimated_budget || 0), 0).toLocaleString('id-ID')}
                    </div>
                    <div className="text-[11px] text-muted-foreground">{tr('Total Estimasi', 'Est. Budget')}</div>
                  </CardContent>
                </Card>
              </div>

              {requests.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="p-8 text-center text-xs text-muted-foreground">
                    {tr('Belum ada pengajuan SPPD perjalanan dinas.', 'No business travel requests yet.')}
                  </CardContent>
                </Card>
              ) : (
                requests.map((r) => (
                  <Card
                    key={r.id}
                    onClick={() => openExpenses(r)}
                    className="active:scale-[0.99] transition cursor-pointer"
                  >
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="info" className="font-mono text-[10px]">
                          {r.sppd_number}
                        </Badge>
                        <Badge variant={statusVariant(r.status)} className="text-[10px] uppercase">
                          {r.status}
                        </Badge>
                      </div>
                      <div>
                        <h3 className="font-bold text-sm text-foreground">{r.destination}</h3>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{r.purpose}</p>
                      </div>
                      <div className="pt-2 border-t border-border flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Calendar size={12} /> {r.departure_date} – {r.return_date}
                        </span>
                        <span className="font-bold text-cyan-600">
                          Rp {(Number(r.per_diem_total || 0) + Number(r.estimated_budget || 0)).toLocaleString('id-ID')}
                        </span>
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
                  data={requests}
                  getRowKey={(r) => r.id}
                  searchPlaceholder={tr('Cari SPPD, karyawan, atau tujuan...', 'Search SPPD, employee, or destination...')}
                  searchText={(r) => `${r.sppd_number || ''} ${r.employee_name || ''} ${r.destination || ''} ${r.purpose || ''}`}
                  emptyMessage={tr('Belum ada pengajuan SPPD perjalanan dinas.', 'No business travel requests yet.')}
                  columns={[
                    {
                      id: 'sppd',
                      header: 'SPPD',
                      sortValue: (r) => r.sppd_number || '',
                      cell: (r) => <span className="font-mono font-bold text-cyan-600">{r.sppd_number}</span>,
                    },
                    {
                      id: 'employee',
                      header: tr('Karyawan', 'Employee'),
                      sortValue: (r) => r.employee_name || '',
                      cell: (r) => <span className="font-semibold text-foreground">{r.employee_name}</span>,
                    },
                    {
                      id: 'destination',
                      header: tr('Tujuan & Keperluan', 'Destination & Purpose'),
                      sortValue: (r) => r.destination || '',
                      cell: (r) => (
                        <div>
                          <p className="font-semibold text-foreground">{r.destination}</p>
                          <p className="text-[11px] text-muted-foreground">{r.purpose}</p>
                        </div>
                      ),
                    },
                    {
                      id: 'dates',
                      header: tr('Tanggal', 'Dates'),
                      sortValue: (r) => r.departure_date || '',
                      cell: (r) => (
                        <div>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                            <Calendar size={11} /> {r.departure_date} → {r.return_date}
                          </span>
                          <p className="text-[10px] text-muted-foreground">{r.days_count} {tr('hari', 'days')}</p>
                        </div>
                      ),
                    },
                    {
                      id: 'budget',
                      header: tr('Per Diem / Budget', 'Per Diem / Budget'),
                      sortValue: (r) => Number(r.per_diem_total || 0),
                      cell: (r) => (
                        <div>
                          <p className="font-semibold text-foreground">Rp {Number(r.per_diem_total || 0).toLocaleString('id-ID')}</p>
                          <p className="text-[10px] text-muted-foreground">Est: Rp {Number(r.estimated_budget || 0).toLocaleString('id-ID')}</p>
                        </div>
                      ),
                    },
                    {
                      id: 'actual',
                      header: tr('Realisasi', 'Actual'),
                      sortValue: (r) => Number(r.actual_expense || 0),
                      cell: (r) => <span className="font-semibold text-foreground">Rp {Number(r.actual_expense || 0).toLocaleString('id-ID')}</span>,
                    },
                    {
                      id: 'status',
                      header: 'Status',
                      sortValue: (r) => r.status || '',
                      cell: (r) => (
                        <Badge variant={statusVariant(r.status)} className="uppercase text-[10px]">
                          {r.status}
                        </Badge>
                      ),
                    },
                    {
                      id: 'actions',
                      header: tr('Aksi', 'Actions'),
                      headerClassName: 'text-right',
                      className: 'text-right',
                      cell: (r) => (
                        <div className="inline-flex items-center gap-1">
                          <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => openExpenses(r)}>
                            <Receipt size={12} /> {tr('Biaya', 'Expenses')}
                          </Button>
                          {canManage && r.status === 'pending' && (
                            <>
                              <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0 text-emerald-600 hover:bg-emerald-500/10" onClick={() => reviewTravel(r.id, 'approved')}>
                                <Check size={14} />
                              </Button>
                              <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10" onClick={() => reviewTravel(r.id, 'rejected')}>
                                <X size={14} />
                              </Button>
                            </>
                          )}
                          {canManage && r.status === 'approved' && (
                            <Button type="button" size="sm" className="h-7 px-2 text-[11px]" onClick={() => reviewTravel(r.id, 'settled')}>
                              Settle
                            </Button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              </CardContent>
            </Card>
          )}

          {/* New SPPD Dialog */}
          <Dialog open={showNew} onOpenChange={setShowNew}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{tr('Ajukan SPPD Perjalanan Dinas', 'Submit Travel Request (SPPD)')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 space-y-4">
                  <div className="space-y-1">
                    <Label>{tr('Kota / Negara Tujuan', 'Destination')}</Label>
                    <Input type="text" required value={destination} onChange={(e) => setDestination(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Keperluan Dinas', 'Purpose')}</Label>
                    <Textarea rows={2} required value={purpose} onChange={(e) => setPurpose(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{tr('Tanggal Berangkat', 'Departure')}</Label>
                      <DatePicker required value={departureDate} onChange={setDepartureDate} />
                    </div>
                    <div className="space-y-1">
                      <Label>{tr('Tanggal Kembali', 'Return')}</Label>
                      <DatePicker required value={returnDate} onChange={setReturnDate} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{tr('Per Diem/Hari (Rp)', 'Daily Per Diem (Rp)')}</Label>
                      <Input type="number" value={perDiemRate} onChange={(e) => setPerDiemRate(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label>{tr('Estimasi Total Budget', 'Est. Total Budget')}</Label>
                      <Input type="number" value={estimatedBudget} onChange={(e) => setEstimatedBudget(e.target.value)} />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setShowNew(false)}>
                    {tr('Batal', 'Cancel')}
                  </Button>
                  <Button type="submit">{tr('Kirim Pengajuan', 'Submit SPPD')}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Expenses Dialog */}
          <Dialog open={Boolean(activeTravel)} onOpenChange={(open) => !open && setActiveTravel(null)}>
            <DialogContent className="max-w-lg">
              {activeTravel && (
                <>
                  <DialogHeader>
                    <DialogTitle>{activeTravel.sppd_number} · {activeTravel.destination}</DialogTitle>
                    <DialogDescription>{tr('Rincian Biaya Perjalanan Dinas', 'Trip Expense Ledger')}</DialogDescription>
                  </DialogHeader>
                  <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 space-y-4">
                    <form onSubmit={addExpense} className="grid grid-cols-2 gap-2.5 bg-muted/30 p-3.5 rounded-xl border border-border">
                      <Select value={expCategory} onValueChange={setExpCategory}>
                        <SelectTrigger className="text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="transport">Transport / Tiket</SelectItem>
                          <SelectItem value="hotel">Hotel / Akomodasi</SelectItem>
                          <SelectItem value="meals">Konsumsi</SelectItem>
                          <SelectItem value="other">Lainnya</SelectItem>
                        </SelectContent>
                      </Select>
                      <DatePicker required value={expDate} onChange={setExpDate} />
                      <Input
                        type="text"
                        placeholder={tr('Keterangan', 'Description')}
                        value={expDesc}
                        onChange={(e) => setExpDesc(e.target.value)}
                        className="text-xs"
                      />
                      <div className="flex gap-1.5">
                        <Input
                          type="number"
                          required
                          placeholder="Rp"
                          value={expAmount}
                          onChange={(e) => setExpAmount(e.target.value)}
                          className="flex-1 text-xs"
                        />
                        <Button type="submit" size="sm">
                          +
                        </Button>
                      </div>
                    </form>

                    <div className="space-y-2">
                      {expenses.length === 0 ? (
                        <p className="text-xs text-muted-foreground text-center py-4">{tr('Belum ada rincian biaya.', 'No expenses logged yet.')}</p>
                      ) : (
                        expenses.map((ex) => (
                          <div key={ex.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs">
                            <div>
                              <p className="font-bold text-foreground uppercase">{ex.category}</p>
                              <p className="text-muted-foreground">{ex.expense_date} {ex.description ? `· ${ex.description}` : ''}</p>
                            </div>
                            <span className="font-bold text-foreground">Rp {Number(ex.amount || 0).toLocaleString('id-ID')}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </DialogContent>
          </Dialog>
        </div>
      )}
    </EssSubpageShell>
  );
};
