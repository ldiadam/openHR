import React, { useEffect, useState } from 'react';
import { GraduationCap, Plus, CheckCircle2, AlertCircle, Trash2, X, Award } from 'lucide-react';
import { apiFetch, apiFetchMeta, getLocalDateString, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { TableSkeleton } from '../components/Skeleton';
import { fileToDownscaledDataUrl } from '../utils/image';

export const TrainingPage: React.FC = () => {
  const { isOwnerAdmin: rawOwnerAdmin, isManager } = useAuth();
  const isEss = window.location.pathname.startsWith('/app/');
  const isOwnerAdmin = !isEss && rawOwnerAdmin;
  const canManage = !isEss && (rawOwnerAdmin || isManager);
  const { tr, formatDate } = useLanguage();

  const [tab, setTab] = useState<'trainings' | 'certifications'>('trainings');
  const [trainings, setTrainings] = useState<any[]>([]);
  const [certifications, setCertifications] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showTrnModal, setShowTrnModal] = useState(false);
  const [trnTitle, setTrnTitle] = useState('');
  const [trnProvider, setTrnProvider] = useState('');
  const [trnCategory, setTrnCategory] = useState('technical');
  const [trnStart, setTrnStart] = useState(getLocalDateString());
  const [trnHours, setTrnHours] = useState('8');
  const [trnLocation, setTrnLocation] = useState('');
  const [trnEmpIds, setTrnEmpIds] = useState<string[]>([]);

  const [showCertModal, setShowCertModal] = useState(false);
  const [certEmpId, setCertEmpId] = useState('');
  const [certName, setCertName] = useState('');
  const [certOrg, setCertOrg] = useState('');
  const [certNumber, setCertNumber] = useState('');
  const [certIssued, setCertIssued] = useState(getLocalDateString());
  const [certExpires, setCertExpires] = useState('');
  const [certFileBase64, setCertFileBase64] = useState('');

  const loadTrainings = async () => {
    const tRes = await apiFetch('/training');
    setTrainings(tRes.trainings || []);
  };

  const loadCertifications = async () => {
    const cRes = await apiFetch('/training/certifications');
    setCertifications(cRes.certifications || []);
  };

  const load = async () => {
    setLoading(true);
    try {
      const [tRes, cRes, eRes] = await Promise.all([
        apiFetch('/training'),
        apiFetch('/training/certifications'),
        canManage ? apiFetchMeta('/employees') : Promise.resolve({ employees: [] }),
      ]);
      setTrainings(tRes.trainings || []);
      setCertifications(cRes.certifications || []);
      setEmployees(eRes.employees || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/training', {
        method: 'POST',
        body: JSON.stringify({
          title: trnTitle,
          provider: trnProvider,
          category: trnCategory,
          start_date: trnStart,
          hours: Number(trnHours) || 0,
          location: trnLocation,
          employee_ids: trnEmpIds,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowTrnModal(false);
      setTrnTitle('');
      setTrnEmpIds([]);
      loadTrainings();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleSaveCert = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/training/certifications', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: certEmpId || undefined,
          name: certName,
          issuing_org: certOrg,
          credential_number: certNumber,
          issued_date: certIssued,
          expires_at: certExpires || null,
          file_base64: certFileBase64 || null,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowCertModal(false);
      setCertName('');
      setCertFileBase64('');
      loadCertifications();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <EssSubpageShell
      title={tr('Pelatihan Saya', 'My Training')}
      subtitle={tr('Kursus, sertifikasi & pelatihan', 'Courses, certifications & learning')}
      backTo="/app/profile"
      fab={
        isEss && tab === 'certifications'
          ? {
              onClick: () => {
                if (!certEmpId && employees[0]) setCertEmpId(employees[0].id);
                setShowCertModal(true);
              },
              label: tr('Sertifikat', 'Add Cert'),
            }
          : undefined
      }
    >
    <div className="space-y-6">
      {!window.location.pathname.startsWith('/app/') && (
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <GraduationCap size={24} className="text-blue-600" />
            <span>{tr('Pelatihan & Sertifikasi', 'Training & Certifications')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {tr('Kelola program pelatihan karyawan serta lisensi/sertifikasi wajib beserta masa berlaku.', 'Manage employee trainings, compliance licenses, and certificate expiration tracking.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {tab === 'trainings' && canManage && (
            <button
              type="button"
              onClick={() => setShowTrnModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 cursor-pointer"
            >
              <Plus size={15} /> {tr('Program Baru', 'New Training')}
            </button>
          )}
          {tab === 'certifications' && isEss && (
        <div className="space-y-2.5">
          {!certifications.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
              {tr('Belum ada data sertifikasi.', 'No certification records yet.')}
            </div>
          ) : (
            certifications.map((c) => {
              const expired = c.expires_at && c.expires_at < today;
              return (
                <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                        <Award size={14} className="text-amber-500 shrink-0" />
                        <span className="truncate">{c.name}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{c.issuing_org || '-'}</div>
                    </div>
                    {c.expires_at ? (
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${expired ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {expired ? tr('Kedaluwarsa', 'Expired') : formatDate(c.expires_at)}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {tr('Seumur hidup', 'No expiry')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                    <span className="font-mono">{c.credential_number || '-'}</span>
                    <div className="flex items-center gap-3">
                      {c.file_key && (
                        <a
                          href={`/api/training/certifications/${c.id}/file?token=${encodeURIComponent(getToken() || '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 font-bold"
                        >
                          {tr('Berkas', 'File')}
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/training/certifications/${c.id}`, { method: 'DELETE' });
                          load();
                        }}
                        className="text-rose-600 cursor-pointer"
                        aria-label={tr('Hapus', 'Delete')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'certifications' && !isEss && (
            <button
              type="button"
              onClick={() => {
                if (!certEmpId && employees[0]) setCertEmpId(employees[0].id);
                setShowCertModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800 cursor-pointer"
            >
              <Plus size={15} /> {tr('Tambah Sertifikat', 'Add Certificate')}
            </button>
          )}
        </div>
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
        <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('trainings')}
            className={`rounded-xl py-2 transition cursor-pointer ${
              tab === 'trainings' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            {tr('Pelatihan', 'Trainings')} ({trainings.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('certifications')}
            className={`rounded-xl py-2 transition cursor-pointer ${
              tab === 'certifications' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            {tr('Sertifikasi', 'Certificates')} ({certifications.length})
          </button>
        </div>
      ) : (
      <div className="flex border-b border-slate-200 gap-6 text-xs font-bold text-slate-500">
        <button
          onClick={() => setTab('trainings')}
          className={`pb-3 border-b-2 -mb-px cursor-pointer ${tab === 'trainings' ? 'border-blue-600 text-blue-600' : 'border-transparent hover:text-slate-800'}`}
        >
          {tr('Program Pelatihan', 'Training Programs')} ({trainings.length})
        </button>
        <button
          onClick={() => setTab('certifications')}
          className={`pb-3 border-b-2 -mb-px cursor-pointer ${tab === 'certifications' ? 'border-blue-600 text-blue-600' : 'border-transparent hover:text-slate-800'}`}
        >
          {tr('Sertifikasi & Lisensi', 'Certifications & Licenses')} ({certifications.length})
        </button>
      </div>
      )}

      {tab === 'trainings' && isEss && (
        <div className="space-y-2.5">
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="h-4 w-20 rounded-full bg-slate-200" />
                  <div className="h-4 w-3/4 rounded bg-slate-200" />
                  <div className="h-3 w-1/2 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : !trainings.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
              {tr('Belum ada program pelatihan.', 'No training programs yet.')}
            </div>
          ) : (
            trainings.map((t) => (
              <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-sm text-slate-900">{t.title}</div>
                  <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-blue-700">
                    {t.category}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  {t.provider || '-'} {t.location ? `· ${t.location}` : ''}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  <span>{t.start_date ? formatDate(t.start_date) : '-'} · {t.hours} {tr('Jam', 'Hours')}</span>
                  <span className="font-semibold text-slate-700">
                    {t.completed_count}/{t.participant_count} {tr('selesai', 'done')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'trainings' && !isEss && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">{tr('Judul Pelatihan', 'Training Title')}</th>
                  <th className="py-3 px-4 font-bold">{tr('Penyelenggara & Lokasi', 'Provider & Location')}</th>
                  <th className="py-3 px-4 font-bold">{tr('Jadwal & Durasi', 'Schedule & Hours')}</th>
                  <th className="py-3 px-4 font-bold">{tr('Peserta', 'Participants')}</th>
                  {isOwnerAdmin && <th className="py-3 px-4 font-bold text-right">{tr('Aksi', 'Action')}</th>}
                </tr>
              </thead>
              {loading ? (
                <TableSkeleton rows={5} columns={5} />
              ) : (
                <tbody className="divide-y divide-slate-100">
                  {trainings.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{t.title}</div>
                        <span className="inline-block mt-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-700">{t.category}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{t.provider || '-'}</div>
                        <div className="text-[11px] text-slate-400">{t.location || '-'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{t.start_date ? formatDate(t.start_date) : '-'}</div>
                        <div className="text-[11px] text-slate-400">{t.hours} {tr('Jam', 'Hours')}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900">{t.completed_count}/{t.participant_count}</span> {tr('selesai', 'completed')}
                      </td>
                      {isOwnerAdmin && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(tr('Hapus pelatihan ini?', 'Delete training?'))) return;
                              await apiFetch(`/training/${t.id}`, { method: 'DELETE' });
                              load();
                            }}
                            className="text-rose-600 hover:text-rose-800 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {!trainings.length && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                        {tr('Belum ada program pelatihan.', 'No training programs yet.')}
                      </td>
                    </tr>
                  )}
                </tbody>
              )}
            </table>
          </div>
        </div>
      )}

      {tab === 'certifications' && isEss && (
        <div className="space-y-2.5">
          {!certifications.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
              {tr('Belum ada data sertifikasi.', 'No certification records yet.')}
            </div>
          ) : (
            certifications.map((c) => {
              const expired = c.expires_at && c.expires_at < today;
              return (
                <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                        <Award size={14} className="text-amber-500 shrink-0" />
                        <span className="truncate">{c.name}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{c.issuing_org || '-'}</div>
                    </div>
                    {c.expires_at ? (
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${expired ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {expired ? tr('Kedaluwarsa', 'Expired') : formatDate(c.expires_at)}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {tr('Seumur hidup', 'No expiry')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                    <span className="font-mono">{c.credential_number || '-'}</span>
                    <div className="flex items-center gap-3">
                      {c.file_key && (
                        <a
                          href={`/api/training/certifications/${c.id}/file?token=${encodeURIComponent(getToken() || '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 font-bold"
                        >
                          {tr('Berkas', 'File')}
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/training/certifications/${c.id}`, { method: 'DELETE' });
                          load();
                        }}
                        className="text-rose-600 cursor-pointer"
                        aria-label={tr('Hapus', 'Delete')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'certifications' && !isEss && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">{tr('Karyawan', 'Employee')}</th>
                  <th className="py-3 px-4 font-bold">{tr('Sertifikat / Lisensi', 'Certificate / License')}</th>
                  <th className="py-3 px-4 font-bold">{tr('Nomor', 'Credential No.')}</th>
                  <th className="py-3 px-4 font-bold">{tr('Berlaku s/d', 'Expires')}</th>
                  <th className="py-3 px-4 font-bold text-right">{tr('Aksi', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {certifications.map((c) => {
                  const expired = c.expires_at && c.expires_at < today;
                  return (
                    <tr key={c.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{c.full_name}</div>
                        <div className="text-[11px] text-slate-400">{c.nik} · {c.department_name || '-'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800 flex items-center gap-1.5"><Award size={13} className="text-amber-500" /> {c.name}</div>
                        <div className="text-[11px] text-slate-400">{c.issuing_org || '-'}</div>
                      </td>
                      <td className="py-3 px-4 font-mono">{c.credential_number || '-'}</td>
                      <td className="py-3 px-4">
                        {c.expires_at ? (
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${expired ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            {formatDate(c.expires_at)} {expired ? `(${tr('Kedaluwarsa', 'Expired')})` : ''}
                          </span>
                        ) : (
                          tr('Seumur hidup', 'No expiry')
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {c.file_key && (
                          <a
                            href={`/api/training/certifications/${c.id}/file?token=${encodeURIComponent(getToken() || '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 font-bold hover:underline"
                          >
                            {tr('Berkas', 'File')}
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/training/certifications/${c.id}`, { method: 'DELETE' });
                            load();
                          }}
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {!certifications.length && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                      {tr('Belum ada data sertifikasi.', 'No certification records yet.')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showTrnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={(e) => e.target === e.currentTarget && setShowTrnModal(false)}>
          <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-black text-slate-900">{tr('Tambah Program Pelatihan', 'New Training Program')}</h3>
              <button type="button" onClick={() => setShowTrnModal(false)}><X size={18} className="text-slate-400" /></button>
            </div>
            <form onSubmit={handleSaveTraining} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-6 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Judul *', 'Title *')}</label>
                <input required value={trnTitle} onChange={(e) => setTrnTitle(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Kategori', 'Category')}</label>
                  <select value={trnCategory} onChange={(e) => setTrnCategory(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5 bg-white">
                    <option value="technical">Technical</option>
                    <option value="safety">Safety / K3</option>
                    <option value="compliance">Compliance</option>
                    <option value="leadership">Leadership</option>
                    <option value="soft_skills">Soft Skills</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Penyelenggara', 'Provider')}</label>
                  <input value={trnProvider} onChange={(e) => setTrnProvider(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Tanggal', 'Date')}</label>
                  <input type="date" value={trnStart} onChange={(e) => setTrnStart(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Durasi (Jam)', 'Hours')}</label>
                  <input type="number" value={trnHours} onChange={(e) => setTrnHours(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Lokasi', 'Location')}</label>
                  <input value={trnLocation} onChange={(e) => setTrnLocation(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2" />
                </div>
              </div>
              {employees.length > 0 && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Pilih Peserta', 'Enroll Employees')}</label>
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 p-2 space-y-1">
                    {employees.map((e) => (
                      <label key={e.id} className="flex items-center gap-2 text-[11px]">
                        <input
                          type="checkbox"
                          checked={trnEmpIds.includes(e.id)}
                          onChange={(ev) =>
                            setTrnEmpIds((prev) =>
                              ev.target.checked ? [...prev, e.id] : prev.filter((x) => x !== e.id)
                            )
                          }
                        />
                        <span>{e.full_name} ({e.nik})</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowTrnModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600">{tr('Batal', 'Cancel')}</button>
                <button type="submit" className="rounded-xl bg-blue-600 px-5 py-2 font-bold text-white hover:bg-blue-700">{tr('Simpan', 'Save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={(e) => e.target === e.currentTarget && setShowCertModal(false)}>
          <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-black text-slate-900">{tr('Tambah Sertifikasi / Lisensi', 'Add Certification / License')}</h3>
              <button type="button" onClick={() => setShowCertModal(false)}><X size={18} className="text-slate-400" /></button>
            </div>
            <form onSubmit={handleSaveCert} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-6 text-xs">
              {canManage && employees.length > 0 && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Karyawan', 'Employee')}</label>
                  <select value={certEmpId} onChange={(e) => setCertEmpId(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5 bg-white">
                    {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.nik})</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Nama Sertifikat / Lisensi *', 'Certificate / License Name *')}</label>
                <input required value={certName} onChange={(e) => setCertName(e.target.value)} placeholder="e.g. Ahli K3 Umum / Forklift SIO" className="w-full rounded-xl border border-slate-300 p-2.5" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Lembaga Penerbit', 'Issuing Org')}</label>
                  <input value={certOrg} onChange={(e) => setCertOrg(e.target.value)} placeholder="Kemnaker / BNSP" className="w-full rounded-xl border border-slate-300 p-2.5" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('No. Sertifikat', 'Credential No.')}</label>
                  <input value={certNumber} onChange={(e) => setCertNumber(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2.5 font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Tgl Terbit', 'Issued Date')}</label>
                  <input type="date" value={certIssued} onChange={(e) => setCertIssued(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{tr('Tgl Kedaluwarsa', 'Expiry Date')}</label>
                  <input type="date" value={certExpires} onChange={(e) => setCertExpires(e.target.value)} className="w-full rounded-xl border border-slate-300 p-2" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tr('Unggah Sertifikat (PDF/Foto)', 'Upload Certificate (PDF/Image)')}</label>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setCertFileBase64(await fileToDownscaledDataUrl(f, 1200, 0.8));
                  }}
                  className="w-full text-[11px]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowCertModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600">{tr('Batal', 'Cancel')}</button>
                <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 font-bold text-white hover:bg-slate-800">{tr('Simpan', 'Save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </EssSubpageShell>
  );
};
