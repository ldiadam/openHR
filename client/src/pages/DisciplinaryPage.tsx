import React, { useEffect, useState } from 'react';
import { ShieldAlert, Plus, CheckCircle2, AlertCircle, Trash2, X, FileText } from 'lucide-react';
import { apiFetch, getLocalDateString, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { TableSkeleton } from '../components/Skeleton';
import { fileToDownscaledDataUrl } from '../utils/image';

export const DisciplinaryPage: React.FC = () => {
  const { isOwnerAdmin: rawOwnerAdmin, isManager } = useAuth();
  const isEss = window.location.pathname.startsWith('/app/');
  const isOwnerAdmin = !isEss && rawOwnerAdmin;
  const canManage = !isEss && (rawOwnerAdmin || isManager);
  const { tr, formatDate } = useLanguage();

  const [warnings, setWarnings] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [empId, setEmpId] = useState('');
  const [level, setLevel] = useState('sp1');
  const [category, setCategory] = useState('conduct');
  const [title, setTitle] = useState('');
  const [incidentDate, setIncidentDate] = useState(getLocalDateString());
  const [issuedDate, setIssuedDate] = useState(getLocalDateString());
  const [expiresAt, setExpiresAt] = useState('');
  const [description, setDescription] = useState('');
  const [attachmentBase64, setAttachmentBase64] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [warnRes, empRes] = await Promise.all([
        apiFetch('/disciplinary'),
        canManage ? apiFetch('/employees') : Promise.resolve({ employees: [] }),
      ]);
      setWarnings(warnRes.warnings || []);
      setEmployees(empRes.employees || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/disciplinary', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: empId,
          level,
          category,
          title,
          incident_date: incidentDate,
          issued_date: issuedDate,
          expires_at: expiresAt || null,
          description,
          attachment_base64: attachmentBase64 || null,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowModal(false);
      setTitle('');
      setDescription('');
      setAttachmentBase64('');
      load();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      const res = await apiFetch(`/disciplinary/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'revoked' }),
      });
      setMsg({ type: 'success', text: res.message });
      load();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(tr('Hapus catatan disipliner ini?', 'Delete this disciplinary record?'))) return;
    try {
      const res = await apiFetch(`/disciplinary/${id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: res.message });
      load();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const levelBadge = (lv: string) => {
    switch (lv) {
      case 'sp3':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'sp2':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'sp1':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <EssSubpageShell
      title={tr('Riwayat SP', 'Disciplinary')}
      subtitle={tr('Catatan pembinaan & surat peringatan', 'Disciplinary records & notices')}
      backTo="/app/profile"
    >
    <div className="space-y-6">
      {!window.location.pathname.startsWith('/app/') && (
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldAlert size={24} className="text-rose-600" />
            <span>{tr('Disipliner & Surat Peringatan (SP1–SP3)', 'Disciplinary & Warning Letters (SP1–SP3)')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {tr('Catat teguran lisan, SP1, SP2, dan SP3 lengkap dengan masa berlaku & lampiran.', 'Track verbal warnings and SP1–SP3 warning letters with validity periods & evidence.')}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              if (!empId && employees[0]) setEmpId(employees[0].id);
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800 cursor-pointer"
          >
            <Plus size={15} />
            <span>{tr('Terbitkan SP / Teguran', 'Issue Warning')}</span>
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

      {isEss ? (
        <div className="space-y-2.5">
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="h-4 w-24 rounded-full bg-slate-200" />
                  <div className="h-4 w-2/3 rounded bg-slate-200" />
                  <div className="h-3 w-1/2 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : !warnings.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
              {tr('Tidak ada catatan disipliner.', 'No disciplinary records.')}
            </div>
          ) : (
            warnings.map((w) => (
              <div key={w.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${levelBadge(w.level)}`}>
                    {w.level}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      w.effective_status === 'active'
                        ? 'bg-rose-50 text-rose-700'
                        : w.effective_status === 'revoked'
                          ? 'bg-slate-100 text-slate-500'
                          : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {w.effective_status}
                  </span>
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900">{w.title}</div>
                  <div className="text-xs text-slate-500 capitalize mt-0.5">
                    {w.category}{w.description ? ` · ${w.description}` : ''}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  <span>
                    {formatDate(w.issued_date)}
                    {w.expires_at ? ` · ${tr('s/d', 'until')} ${formatDate(w.expires_at)}` : ''}
                  </span>
                  {w.attachment_key && (
                    <a
                      href={`/api/disciplinary/${w.id}/attachment?token=${encodeURIComponent(getToken() || '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 font-bold"
                    >
                      <FileText size={13} /> PDF
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-bold">{tr('Karyawan', 'Employee')}</th>
                <th className="py-3 px-4 font-bold">{tr('Level', 'Level')}</th>
                <th className="py-3 px-4 font-bold">{tr('Pelanggaran', 'Infraction')}</th>
                <th className="py-3 px-4 font-bold">{tr('Tanggal Terbit & Berlaku', 'Issued & Valid Until')}</th>
                <th className="py-3 px-4 font-bold">{tr('Status', 'Status')}</th>
                <th className="py-3 px-4 font-bold text-right">{tr('Aksi', 'Actions')}</th>
              </tr>
            </thead>
            {loading ? (
              <TableSkeleton rows={6} columns={6} />
            ) : (
              <tbody className="divide-y divide-slate-100">
                {warnings.map((w) => (
                  <tr key={w.id}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{w.full_name}</div>
                      <div className="text-[11px] text-slate-400">{w.nik} · {w.department_name || '-'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${levelBadge(w.level)}`}>
                        {w.level}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-bold text-slate-800">{w.title}</div>
                      <div className="text-[11px] text-slate-500 capitalize">{w.category} · {w.description || ''}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{formatDate(w.issued_date)}</div>
                      {w.expires_at && (
                        <div className="text-[10px] text-slate-400">{tr('s/d', 'until')} {formatDate(w.expires_at)}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        w.effective_status === 'active'
                          ? 'bg-rose-50 text-rose-700'
                          : w.effective_status === 'revoked'
                            ? 'bg-slate-100 text-slate-500'
                            : 'bg-amber-50 text-amber-700'
                      }`}>
                        {w.effective_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {w.attachment_key && (
                          <a
                            href={`/api/disciplinary/${w.id}/attachment?token=${encodeURIComponent(getToken() || '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline"
                          >
                            <FileText size={13} /> PDF
                          </a>
                        )}
                        {canManage && w.effective_status === 'active' && (
                          <button
                            type="button"
                            onClick={() => handleRevoke(w.id)}
                            className="text-amber-700 font-bold hover:underline cursor-pointer"
                          >
                            {tr('Cabut', 'Revoke')}
                          </button>
                        )}
                        {isOwnerAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(w.id)}
                            className="text-rose-600 hover:text-rose-800 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!warnings.length && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                      {tr('Belum ada catatan disipliner.', 'No disciplinary records yet.')}
                    </td>
                  </tr>
                )}
              </tbody>
            )}
          </table>
        </div>
      </div>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-black text-slate-900">{tr('Terbitkan Surat Peringatan', 'Issue Warning Letter')}</h3>
              <button type="button" onClick={() => setShowModal(false)}><X size={18} className="text-slate-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-6 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Karyawan *', 'Employee *')}</label>
                <select required value={empId} onChange={(e) => setEmpId(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5 bg-white">
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.nik})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Tingkat Sanksi', 'Warning Level')}</label>
                  <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5 bg-white font-bold">
                    <option value="verbal">{tr('Teguran Lisan', 'Verbal Warning')}</option>
                    <option value="sp1">SP 1</option>
                    <option value="sp2">SP 2</option>
                    <option value="sp3">SP 3</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Kategori', 'Category')}</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5 bg-white">
                    <option value="conduct">{tr('Perilaku / Disiplin', 'Conduct')}</option>
                    <option value="attendance">{tr('Kehadiran / Absensi', 'Attendance')}</option>
                    <option value="performance">{tr('Kinerja', 'Performance')}</option>
                    <option value="policy">{tr('Pelanggaran SOP', 'Policy Breach')}</option>
                    <option value="safety">{tr('Keselamatan Kerja (K3)', 'Safety')}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Judul / Ringkasan *', 'Title / Summary *')}</label>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Mangkir 3 hari berturut-turut" className="w-full rounded-xl border border-slate-300 p-2.5" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Tgl Kejadian', 'Incident')}</label>
                  <input type="date" value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Tgl Terbit', 'Issued')}</label>
                  <input type="date" value={issuedDate} onChange={(e) => setIssuedDate(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Berlaku s/d', 'Expires')}</label>
                  <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Kronologi & Keterangan', 'Details & Notes')}</label>
                <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Lampiran Surat / Bukti (Opsional)', 'Signed Letter / Evidence (Optional)')}</label>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setAttachmentBase64(await fileToDownscaledDataUrl(f, 1200, 0.8));
                  }}
                  className="w-full text-[11px]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600">{tr('Batal', 'Cancel')}</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-rose-600 px-5 py-2 font-bold text-white hover:bg-rose-700 disabled:opacity-50">
                  {saving ? '...' : tr('Simpan SP', 'Issue Warning')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </EssSubpageShell>
  );
};
