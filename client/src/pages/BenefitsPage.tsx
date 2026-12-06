import React, { useEffect, useState } from 'react';
import { HeartHandshake, Plus, Trash2, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';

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
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <HeartHandshake size={24} className="text-emerald-600" />
            <span>{tr('Plafon Benefit & Klaim Medis', 'Benefit & Medical Claim Plans')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {tr('Atur batas plafon tahunan klaim medis, kacamata, dan benefit lain per level atau seluruh karyawan.', 'Configure annual medical, optical, and wellness claim allowances by level or company-wide.')}
          </p>
        </div>
        {isOwnerAdmin && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-700 cursor-pointer"
          >
            <Plus size={15} /> {tr('Tambah Plafon Benefit', 'Add Benefit Plan')}
          </button>
        )}
      </div>
      )}

      {msg && (
        <div className={`p-4 rounded-2xl text-xs flex items-center gap-2 ${msg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
          {msg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span className="flex-1 font-medium">{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)}>✕</button>
        </div>
      )}

      {balances.length > 0 && (
        <div className={isEss ? 'space-y-2.5' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'}>
          {balances.map((b) => {
            const pct = b.annual_limit > 0 ? Math.min(100, Math.round((b.used_amount / b.annual_limit) * 100)) : 0;
            return (
              <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900 truncate">{b.name}</span>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">{b.category}</span>
                </div>
                <div className="text-lg font-black text-emerald-600 tabular-nums">{formatCurrency(b.remaining_amount)}</div>
                <div className="text-[11px] text-slate-500">
                  {tr('Terpakai', 'Used')}: {formatCurrency(b.used_amount)} / {formatCurrency(b.annual_limit)}
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isEss ? (
        <div className="space-y-2.5">
          <div className="text-xs font-bold text-slate-700 px-0.5">{tr('Daftar Plafon Benefit', 'Benefit Plans')}</div>
          {!plans.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
              {tr('Belum ada plafon benefit.', 'No benefit plans configured yet.')}
            </div>
          ) : (
            plans.map((p) => (
              <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 truncate">{p.name}</div>
                    {p.description && <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{p.description}</div>}
                  </div>
                  <span className="shrink-0 font-black text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                    {formatCurrency(p.annual_limit)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
                  <span className="font-mono font-semibold text-slate-700">{p.category}</span>
                  <span>{p.level_name ? `${p.level_code} · ${p.level_name}` : tr('Semua Karyawan', 'All Employees')}</span>
                </div>
              </div>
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
                    <div className="font-semibold text-zinc-900">{p.name}</div>
                    {p.description && <div className="text-[11px] text-zinc-400">{p.description}</div>}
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
                cell: (p) => <span className="font-bold text-emerald-700">{formatCurrency(p.annual_limit)}</span>,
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
                          className="h-7 w-7 p-0 text-rose-600 hover:bg-rose-50"
                          onClick={async () => {
                            if (!window.confirm(tr('Hapus plafon benefit ini?', 'Delete this benefit plan?'))) return;
                            await apiFetch(`/benefits/plans/${p.id}`, { method: 'DELETE' });
                            load();
                          }}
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
          <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-black text-slate-900">{tr('Tambah Plafon Benefit', 'New Benefit Plan')}</h3>
              <button type="button" onClick={() => setShowModal(false)}><X size={18} className="text-slate-400" /></button>
            </div>
            <form onSubmit={handleSave} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-6 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Nama Plafon *', 'Plan Name *')}</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rawat Jalan / Gigi" className="w-full rounded-xl border border-slate-300 p-2.5" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Kategori Klaim *', 'Claim Category *')}</label>
                  <input required value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Medical / Optical / Dental" className="w-full rounded-xl border border-slate-300 p-2.5" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Batas Tahunan (Rp) *', 'Annual Limit (Rp) *')}</label>
                  <input required type="number" min="0" step="100000" value={annualLimit} onChange={(e) => setAnnualLimit(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5 font-bold" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Khusus Level (Opsional)', 'Target Level (Optional)')}</label>
                <select value={levelId} onChange={(e) => setLevelId(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5 bg-white">
                  <option value="">{tr('Semua Karyawan', 'All Employees')}</option>
                  {levels.map((lv) => <option key={lv.id} value={lv.id}>{lv.code} · {lv.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Keterangan', 'Description')}</label>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600">{tr('Batal', 'Cancel')}</button>
                <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700">{tr('Simpan', 'Save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </EssSubpageShell>
  );
};
