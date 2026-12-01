import React, { useEffect, useState } from 'react';
import { Plane, Plus, Check, X, Receipt, Calendar } from 'lucide-react';
import { apiFetch, getLocalDateString } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssHeroActionButton, EssSubpageShell } from '../components/EssSubpageShell';
import { PageSkeleton } from '../components/Skeleton';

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
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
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
    setShowNew(false);
    setDestination('');
    setPurpose('');
    await loadData();
  };

  const reviewTravel = async (id: string, status: 'approved' | 'rejected' | 'settled') => {
    await apiFetch(`/travel/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const openExpenses = async (trv: any) => {
    setActiveTravel(trv);
    const res = await apiFetch(`/travel/${trv.id}/expenses`);
    const list = res.expenses || [];
    setExpenses(list);
    const total = list.reduce((sum: number, item: any) => sum + Number(item.amount || 0), 0);
    setRequests((prev) => prev.map((r) => (r.id === trv.id ? { ...r, total_expenses: total } : r)));
  };

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTravel) return;
    await apiFetch(`/travel/${activeTravel.id}/expenses`, {
      method: 'POST',
      body: JSON.stringify({
        category: expCategory,
        description: expDesc,
        amount: Number(expAmount || 0),
        expense_date: expDate,
      }),
    });
    setExpDesc('');
    setExpAmount('');
    await openExpenses(activeTravel);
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
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Plane className="text-cyan-600" size={24} />
            {tr('Perjalanan Dinas (SPPD & Per Diem)', 'Business Travel & SPPD')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {tr(
              'Ajukan Surat Perintah Perjalanan Dinas (SPPD), estimasi uang saku harian (per diem), dan realisasi biaya.',
              'Submit official travel requests (SPPD), per diem allowances, and trip expense settlements.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-cyan-700 cursor-pointer"
        >
          <Plus size={15} />
          {tr('Ajukan SPPD', 'New Travel Request')}
        </button>
      </div>
      )}

      {isEss ? (
        <div className="space-y-3">
          {/* Native Mobile Summary KPI */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 text-center shadow-2xs">
              <div className="text-lg font-black text-slate-900">{requests.length}</div>
              <div className="text-[11px] text-slate-500">{tr('Total SPPD', 'Total Trips')}</div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 text-center shadow-2xs">
              <div className="text-sm font-black text-cyan-700 truncate">
                Rp {requests.reduce((acc, r) => acc + Number(r.per_diem_total || 0) + Number(r.estimated_budget || 0), 0).toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-slate-500">{tr('Total Estimasi', 'Est. Budget')}</div>
            </div>
          </div>

          {requests.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
              {tr('Belum ada pengajuan SPPD perjalanan dinas.', 'No business travel requests yet.')}
            </div>
          ) : (
            requests.map((r) => (
              <div
                key={r.id}
                onClick={() => openExpenses(r)}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2.5 active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-cyan-50 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-700">
                    {r.sppd_number}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      r.status === 'settled' || r.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700'
                        : r.status === 'rejected'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">{r.destination}</h3>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{r.purpose}</p>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Calendar size={12} /> {r.departure_date} – {r.return_date}
                  </span>
                  <span className="font-bold text-cyan-700">
                    Rp {(Number(r.per_diem_total || 0) + Number(r.estimated_budget || 0)).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">SPPD</th>
                <th className="px-4 py-3">{tr('Karyawan', 'Employee')}</th>
                <th className="px-4 py-3">{tr('Tujuan & Keperluan', 'Destination & Purpose')}</th>
                <th className="px-4 py-3">{tr('Tanggal', 'Dates')}</th>
                <th className="px-4 py-3">{tr('Per Diem / Budget', 'Per Diem / Budget')}</th>
                <th className="px-4 py-3">{tr('Realisasi', 'Actual')}</th>
                <th className="px-4 py-3">{tr('Status', 'Status')}</th>
                <th className="px-4 py-3 text-right">{tr('Aksi', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    {tr('Belum ada pengajuan SPPD perjalanan dinas.', 'No business travel requests yet.')}
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-cyan-800">{r.sppd_number}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{r.employee_name}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{r.destination}</p>
                      <p className="text-[11px] text-slate-500">{r.purpose}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                        <Calendar size={11} /> {r.departure_date} → {r.return_date}
                      </span>
                      <p className="text-[10px] text-slate-400">{r.days_count} {tr('hari', 'days')}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">Rp {Number(r.per_diem_total || 0).toLocaleString('id-ID')}</p>
                      <p className="text-[10px] text-slate-500">Est: Rp {Number(r.estimated_budget || 0).toLocaleString('id-ID')}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      Rp {Number(r.actual_expense || 0).toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          r.status === 'settled' || r.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : r.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openExpenses(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Receipt size={12} /> {tr('Biaya', 'Expenses')}
                        </button>
                        {canManage && r.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => reviewTravel(r.id, 'approved')}
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => reviewTravel(r.id, 'rejected')}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          </>
                        )}
                        {canManage && r.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => reviewTravel(r.id, 'settled')}
                            className="rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                          >
                            Settle
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* New SPPD Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-3xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <h3 className="font-bold text-slate-900">{tr('Ajukan SPPD Perjalanan Dinas', 'Submit Travel Request (SPPD)')}</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Kota / Negara Tujuan', 'Destination')}</label>
                <input type="text" required value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Keperluan Dinas', 'Purpose')}</label>
                <textarea rows={2} required value={purpose} onChange={(e) => setPurpose(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Tanggal Berangkat', 'Departure')}</label>
                  <input type="date" required value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Tanggal Kembali', 'Return')}</label>
                  <input type="date" required value={returnDate} onChange={(e) => setReturnDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Per Diem/Hari (Rp)', 'Daily Per Diem (Rp)')}</label>
                  <input type="number" value={perDiemRate} onChange={(e) => setPerDiemRate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Estimasi Total Budget', 'Est. Total Budget')}</label>
                  <input type="number" value={estimatedBudget} onChange={(e) => setEstimatedBudget(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowNew(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
                  {tr('Batal', 'Cancel')}
                </button>
                <button type="submit" className="rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                  {tr('Kirim Pengajuan', 'Submit SPPD')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expenses Modal */}
      {activeTravel && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-3xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <div>
                <h3 className="font-bold text-slate-900">{activeTravel.sppd_number} · {activeTravel.destination}</h3>
                <p className="text-xs text-slate-500">{tr('Rincian Biaya Perjalanan Dinas', 'Trip Expense Ledger')}</p>
              </div>
              <button type="button" onClick={() => setActiveTravel(null)} className="p-1 text-slate-400 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <form onSubmit={addExpense} className="grid grid-cols-2 gap-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs">
                  <option value="transport">Transport / Tiket</option>
                  <option value="hotel">Hotel / Akomodasi</option>
                  <option value="meals">Konsumsi</option>
                  <option value="other">Lainnya</option>
                </select>
                <input type="date" required value={expDate} onChange={(e) => setExpDate(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs" />
                <input type="text" placeholder={tr('Keterangan', 'Description')} value={expDesc} onChange={(e) => setExpDesc(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs" />
                <div className="flex gap-1.5">
                  <input type="number" required placeholder="Rp" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs" />
                  <button type="submit" className="rounded-xl bg-cyan-600 px-3 py-2 text-xs font-semibold text-white cursor-pointer">
                    +
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {expenses.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">{tr('Belum ada rincian biaya.', 'No expenses logged yet.')}</p>
                ) : (
                  expenses.map((ex) => (
                    <div key={ex.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs">
                      <div>
                        <p className="font-bold text-slate-800 uppercase">{ex.category}</p>
                        <p className="text-slate-500">{ex.expense_date} {ex.description ? `· ${ex.description}` : ''}</p>
                      </div>
                      <span className="font-bold text-slate-900">Rp {Number(ex.amount || 0).toLocaleString('id-ID')}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    )}
    </EssSubpageShell>
  );
};
