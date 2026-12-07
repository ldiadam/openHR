import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  ArrowLeft,
  Trash2,
  MapPin,
  Image as ImageIcon,
  Smartphone,
  ScanLine,
} from 'lucide-react';
import { apiFetch, getLocalDateString, getToken } from '../api';
import { TableSkeleton } from '../components/Skeleton';
import { LocationMap } from '../components/LocationMap';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/ui/data-table';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

export const HRAttendance: React.FC = () => {
  const navigate = useNavigate();
  const { t, tr, formatDate } = useLanguage();
  const [activeTab, setActiveTab] = useState<'today' | 'recap' | 'corrections' | 'visits'>('today');
  const [selectedDate, setSelectedDate] = useState(getLocalDateString());
  const [todayData, setTodayData] = useState<any>({ summary: {}, records: [] });
  const [corrections, setCorrections] = useState<any[]>([]);
  const [clientVisits, setClientVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFpModal, setShowFpModal] = useState(false);
  const [fpText, setFpText] = useState('');
  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string; date: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [detailRecord, setDetailRecord] = useState<any>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [todayRes, corrRes, visitsRes] = await Promise.all([
        apiFetch(`/attendance/today?date=${selectedDate}`),
        apiFetch('/attendance/corrections'),
        apiFetch(`/client-visits?date=${selectedDate}`).catch(() => ({ visits: [] })),
      ]);
      setTodayData(todayRes);
      setCorrections(corrRes.corrections || []);
      setClientVisits(visitsRes.visits || []);
    } catch (err: any) {
      console.warn('Attendance err:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedDate, activeTab]);

  const handleReviewCorrection = async (id: string, status: 'approved' | 'rejected') => {
    const note = prompt(
      tr(
        `Catatan ${status === 'approved' ? 'persetujuan' : 'penolakan'} (opsional):`,
        `Review note for ${status === 'approved' ? 'approval' : 'rejection'} (optional):`
      )
    );
    try {
      const res = await apiFetch(`/attendance/corrections/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status, note }),
      });
      setMsg({ type: 'success', text: res.message });
      loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleImportFingerprint = async () => {
    // Expected format per line: EMP001,2026-10-05,08:25:00,in
    const lines = fpText.trim().split('\n');
    const logs = lines
      .map((l) => {
        const parts = l.split(',');
        if (parts.length >= 4) {
          return {
            nik: parts[0].trim(),
            date: parts[1].trim(),
            time: parts[2].trim(),
            type: parts[3].trim().toLowerCase(),
          };
        }
        return null;
      })
      .filter(Boolean);

    if (logs.length === 0) {
      toast.error(tr('Format log fingerprint tidak valid. Contoh per baris: EMP001,2026-10-05,08:25:00,in', 'Invalid fingerprint log format. Example per line: EMP001,2026-10-05,08:25:00,in'));
      return;
    }

    try {
      const res = await apiFetch('/attendance/import-fingerprint', {
        method: 'POST',
        body: JSON.stringify({ logs }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowFpModal(false);
      setFpText('');
      loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiFetch(`/attendance/${deleteTarget.id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: res.message || tr('Data presensi berhasil dihapus.', 'Attendance record deleted successfully.') });
      setDeleteTarget(null);
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menghapus data presensi.', 'Failed to delete attendance record.') });
    } finally {
      setDeleting(false);
    }
  };

  const statusBadge = (status: string, lateMins: number) => {
    switch (status) {
      case 'present':
        return <Badge variant="success" className="text-[10px]">{t.attendance.presentOnTime}</Badge>;
      case 'late':
        return <Badge variant="warning" className="text-[10px]">{t.attendance.late} {lateMins}m</Badge>;
      case 'on_leave':
        return <Badge variant="info" className="text-[10px]">{t.attendance.onLeave}</Badge>;
      case 'sick':
        return <Badge variant="secondary" className="border-transparent bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 text-[10px]">{t.attendance.sick}</Badge>;
      case 'absent':
        return <Badge variant="destructive" className="text-[10px]">{t.attendance.absent}</Badge>;
      case 'early_leave':
        return <Badge variant="secondary" className="border-transparent bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300 text-[10px]">{t.attendance.earlyLeave}</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px]">{status}</Badge>;
    }
  };

  const sourceLabel = (source?: string) => {
    switch (source) {
      case 'fingerprint':
        return tr('Fingerprint', 'Fingerprint');
      case 'manual':
        return tr('Manual HR', 'Manual HR');
      case 'mobile':
        return tr('Mobile (GPS + Selfie)', 'Mobile (GPS + Selfie)');
      default:
        return source || '-';
    }
  };

  const formatDistance = (meters: any) => {
    if (meters === null || meters === undefined || meters === '') return null;
    const value = Number(meters);
    if (Number.isNaN(value)) return null;
    return value >= 1000 ? `${(value / 1000).toFixed(2)} km` : `${Math.round(value)} m`;
  };

  const correctionStatusLabel = (status: string) => {
    switch (status) {
      case 'approved':
        return tr('Disetujui', 'Approved');
      case 'rejected':
        return tr('Ditolak', 'Rejected');
      case 'pending':
        return tr('Menunggu', 'Pending');
      default:
        return status;
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigate('/')}
          className="h-auto px-1.5 py-0.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={13} />
          <span>{t.nav.dashboard}</span>
        </Button>
        <span className="text-border">/</span>
        <span className="font-semibold text-foreground">{t.attendance.title}</span>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">{t.attendance.title}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t.attendance.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowFpModal(true)}>
            <Upload size={15} />
            <span>{t.attendance.importFingerprint}</span>
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList>
          <TabsTrigger value="today">
            {tr('Kehadiran Hari Ini', "Today's Attendance")}
          </TabsTrigger>
          <TabsTrigger value="corrections" className="gap-1.5">
            <span>{tr('Inbox Koreksi Presensi', 'Attendance Correction Inbox')}</span>
            {corrections.filter((c) => c.status === 'pending').length > 0 && (
              <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                {corrections.filter((c) => c.status === 'pending').length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="visits" className="gap-1.5">
            <span>{tr('Kunjungan Klien', 'Client Visits')}</span>
            {clientVisits.length > 0 && (
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                {clientVisits.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {activeTab === 'visits' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Label className="text-xs font-semibold text-foreground">{tr('Pilih Tanggal:', 'Select Date:')}</Label>
            <DatePicker
              value={selectedDate}
              onChange={setSelectedDate}
              className="w-44"
            />
          </div>
          <Card>
            <CardContent className="p-4 sm:p-5">
              <DataTable
                data={clientVisits}
                getRowKey={(v) => v.id}
                searchPlaceholder={tr('Cari karyawan, klien, atau tujuan...', 'Search employee, client, or purpose...')}
                searchText={(v) => `${v.full_name || ''} ${v.nik || ''} ${v.client_name || ''} ${v.company_name || ''} ${v.purpose || ''}`}
                emptyMessage={tr('Belum ada kunjungan klien pada tanggal ini.', 'No client visits logged on this date.')}
                columns={[
                  {
                    id: 'employee',
                    header: tr('Karyawan', 'Employee'),
                    sortValue: (v) => v.full_name || '',
                    cell: (v) => (
                      <div>
                        <div className="font-semibold text-foreground">{v.full_name}</div>
                        <div className="text-[11px] text-muted-foreground">{v.nik} · {v.department_name || '-'}</div>
                      </div>
                    ),
                  },
                  {
                    id: 'client',
                    header: tr('Klien / Perusahaan', 'Client / Company'),
                    sortValue: (v) => v.client_name || '',
                    cell: (v) => (
                      <div>
                        <div className="font-semibold text-foreground">{v.client_name}</div>
                        {v.company_name && <div className="text-[11px] text-muted-foreground">{v.company_name}</div>}
                      </div>
                    ),
                  },
                  {
                    id: 'time',
                    header: tr('Check-In / Out', 'In / Out'),
                    cell: (v) => (
                      <div className="font-mono space-y-1">
                        <div>{String(v.check_in_time || '').slice(0, 5)} → {v.check_out_time ? String(v.check_out_time).slice(0, 5) : '--:--'}</div>
                        <Badge variant={v.status === 'completed' ? 'success' : 'info'}>
                          {v.status === 'completed' ? tr('Selesai', 'Completed') : tr('Sedang Berkunjung', 'On Site')}
                        </Badge>
                      </div>
                    ),
                  },
                  {
                    id: 'purpose',
                    header: tr('Tujuan & Catatan', 'Purpose & Notes'),
                    cell: (v) => (
                      <div className="max-w-xs">
                        {v.purpose && <div className="font-medium text-foreground">{v.purpose}</div>}
                        {v.notes && <div className="text-[11px] text-muted-foreground">{v.notes}</div>}
                      </div>
                    ),
                  },
                  {
                    id: 'gps',
                    header: tr('Lokasi GPS', 'GPS Location'),
                    cell: (v) =>
                      v.check_in_lat && v.check_in_lng ? (
                        <a
                          href={`https://www.google.com/maps?q=${v.check_in_lat},${v.check_in_lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 font-mono text-[10px] font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80"
                        >
                          <MapPin size={11} />
                          {Number(v.check_in_lat).toFixed(4)}, {Number(v.check_in_lng).toFixed(4)}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      ),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'today' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Label className="text-xs font-semibold text-foreground">{tr('Pilih Tanggal:', 'Select Date:')}</Label>
              <DatePicker
                value={selectedDate}
                onChange={setSelectedDate}
                className="w-44"
              />
            </div>
          </div>

          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr('Karyawan', 'Employee')}</TableHead>
                  <TableHead>{tr('Masuk / Pulang', 'In / Out')}</TableHead>
                  <TableHead>{tr('Status', 'Status')}</TableHead>
                  <TableHead>{tr('Lokasi & Jarak', 'Location & Distance')}</TableHead>
                  <TableHead>{tr('Bukti', 'Evidence')}</TableHead>
                  <TableHead>{tr('Sumber', 'Source')}</TableHead>
                  <TableHead className="text-right">{tr('Aksi', 'Action')}</TableHead>
                </TableRow>
              </TableHeader>
              {loading ? (
                <TableSkeleton rows={6} columns={7} />
              ) : (
                <TableBody>
                  {(todayData.records || []).map((r: any) => {
                    const outOfGeofence =
                      r.clock_in_status === 'out_of_geofence' || r.clock_out_status === 'out_of_geofence';
                    const hasLocation = r.clock_in_lat !== null && r.clock_in_lat !== undefined && r.attendance_id;
                    return (
                      <TableRow key={r.employee_id} className="align-top">
                        <TableCell>
                          <div className="font-bold text-foreground">{r.full_name}</div>
                          <div className="font-mono text-[10px] text-muted-foreground">
                            {r.nik} · {r.department_name || '-'}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="font-mono font-semibold text-foreground">
                            {r.clock_in_time || '--:--'}
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {r.clock_out_time || '--:--'}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            {statusBadge(r.status, r.late_minutes)}
                            {r.late_minutes > 0 && (
                              <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                +{r.late_minutes} {tr('menit', 'min')}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {hasLocation ? (
                            <Badge variant={outOfGeofence ? 'warning' : 'success'} className="gap-1 text-[10px]">
                              <MapPin size={11} />
                              {outOfGeofence
                                ? tr('Di luar geofence', 'Outside geofence')
                                : tr('Dalam geofence', 'Inside geofence')}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground/50">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {r.attendance_id && (r.clock_in_photo_key || r.clock_out_photo_key) ? (
                            <div className="flex items-center gap-1">
                              {r.clock_in_photo_key && (
                                <a
                                  href={`/api/attendance/${r.attendance_id}/photo?type=in&token=${getToken()}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80"
                                >
                                  <ImageIcon size={11} />
                                  {tr('Masuk', 'In')}
                                </a>
                              )}
                              {r.clock_out_photo_key && (
                                <a
                                  href={`/api/attendance/${r.attendance_id}/photo?type=out&token=${getToken()}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950/80"
                                >
                                  <ImageIcon size={11} />
                                  {tr('Pulang', 'Out')}
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">{tr('Tanpa foto', 'No photo')}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                            {r.source === 'fingerprint' ? <ScanLine size={12} /> : <Smartphone size={12} />}
                            {sourceLabel(r.source)}
                          </div>
                          {r.is_offline_sync === 1 && (
                            <div className="mt-0.5 text-[10px] text-sky-600 dark:text-sky-400">{tr('Sinkron offline', 'Offline synced')}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {r.attendance_id && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setDetailRecord({ ...r, date: selectedDate })}
                                className="h-7 px-2 text-[11px]"
                                title={tr('Lihat detail presensi', 'View attendance detail')}
                              >
                                {tr('Detail', 'Detail')}
                              </Button>
                            )}
                            {r.attendance_id ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  setDeleteTarget({
                                    id: r.attendance_id,
                                    name: r.full_name,
                                    date: selectedDate,
                                  })
                                }
                                className="h-7 w-7 text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                                title={tr('Hapus Presensi', 'Delete Attendance')}
                              >
                                <Trash2 size={15} />
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground/50">-</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!(todayData.records || []).length && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                        {tr('Belum ada data presensi pada tanggal ini.', 'No attendance data for this date.')}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              )}
            </Table>
          </Card>
        </div>
      )}

      {activeTab === 'corrections' && (
        <Card>
          <CardContent className="p-4 sm:p-5">
            {loading ? (
              <table className="w-full">
                <TableSkeleton rows={5} columns={6} />
              </table>
            ) : (
              <DataTable
                data={corrections}
                getRowKey={(c) => c.id}
                searchPlaceholder={tr('Cari nama karyawan atau alasan...', 'Search employee name or reason...')}
                searchText={(c) => `${c.full_name || ''} ${c.reason || ''} ${c.correction_date || ''}`}
                emptyMessage={tr('Tidak ada pengajuan koreksi presensi.', 'No attendance correction requests.')}
                columns={[
                  {
                    id: 'employee',
                    header: tr('Karyawan', 'Employee'),
                    sortValue: (c) => c.full_name || '',
                    cell: (c) => <span className="font-semibold text-foreground">{c.full_name}</span>,
                  },
                  {
                    id: 'date',
                    header: tr('Tanggal', 'Date'),
                    sortValue: (c) => c.correction_date || '',
                    cell: (c) => formatDate(c.correction_date),
                  },
                  {
                    id: 'time',
                    header: tr('Jam Diajukan', 'Requested Time'),
                    cell: (c) => (
                      <span className="font-mono text-xs">
                        {tr('Masuk', 'In')}: {c.requested_clock_in || '-'} | {tr('Pulang', 'Out')}: {c.requested_clock_out || '-'}
                      </span>
                    ),
                  },
                  {
                    id: 'reason',
                    header: tr('Alasan', 'Reason'),
                    cell: (c) => <span className="italic text-muted-foreground max-w-xs block truncate">{c.reason}</span>,
                  },
                  {
                    id: 'status',
                    header: 'Status',
                    sortValue: (c) => c.status || '',
                    cell: (c) => (
                      <Badge
                        variant={
                          c.status === 'approved' ? 'success' : c.status === 'rejected' ? 'destructive' : 'warning'
                        }
                      >
                        {correctionStatusLabel(c.status)}
                      </Badge>
                    ),
                  },
                  {
                    id: 'actions',
                    header: tr('Aksi', 'Action'),
                    headerClassName: 'text-right',
                    className: 'text-right',
                    cell: (c) =>
                      c.status === 'pending' ? (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => handleReviewCorrection(c.id, 'approved')}
                          >
                            {tr('Setujui', 'Approve')}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => handleReviewCorrection(c.id, 'rejected')}
                          >
                            {tr('Tolak', 'Reject')}
                          </Button>
                        </div>
                      ) : null,
                  },
                ]}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* ATTENDANCE DETAIL MODAL */}
      <Dialog open={Boolean(detailRecord)} onOpenChange={(open) => !open && setDetailRecord(null)}>
        <DialogContent className="max-w-lg p-0">
          {detailRecord && (
            <>
              <DialogHeader>
                <DialogTitle>{detailRecord.full_name}</DialogTitle>
                <DialogDescription>
                  {detailRecord.nik} · {detailRecord.department_name || '-'} · {formatDate(detailRecord.date)}
                </DialogDescription>
              </DialogHeader>

              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-4">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-muted/40 border border-border p-3">
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">{tr('Jam Masuk', 'Clock In')}</div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-foreground">{detailRecord.clock_in_time || '--:--'}</div>
                    <div className="mt-1">
                      <Badge
                        variant={
                          detailRecord.clock_in_status === 'out_of_geofence'
                            ? 'warning'
                            : detailRecord.clock_in_status
                              ? 'success'
                              : 'secondary'
                        }
                        className="gap-1 text-[10px]"
                      >
                        <MapPin size={11} />
                        {detailRecord.clock_in_status === 'out_of_geofence'
                          ? tr('Di luar geofence', 'Outside geofence')
                          : detailRecord.clock_in_status
                            ? tr('Dalam geofence', 'Inside geofence')
                            : tr('Tidak ada data', 'No data')}
                      </Badge>
                    </div>
                    {formatDistance(detailRecord.clock_in_distance_meters) && (
                      <div className="mt-1 text-[10px] text-muted-foreground">
                        {tr('Jarak', 'Distance')}: {formatDistance(detailRecord.clock_in_distance_meters)}
                      </div>
                    )}
                    {detailRecord.clock_in_geofence_reason && (
                      <div className="mt-1 text-[10px] italic text-muted-foreground">"{detailRecord.clock_in_geofence_reason}"</div>
                    )}
                  </div>

                  <div className="rounded-xl bg-muted/40 border border-border p-3">
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">{tr('Jam Pulang', 'Clock Out')}</div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-foreground">{detailRecord.clock_out_time || '--:--'}</div>
                    <div className="mt-1">
                      <Badge
                        variant={
                          detailRecord.clock_out_status === 'out_of_geofence'
                            ? 'warning'
                            : detailRecord.clock_out_status
                              ? 'success'
                              : 'secondary'
                        }
                        className="gap-1 text-[10px]"
                      >
                        <MapPin size={11} />
                        {detailRecord.clock_out_status === 'out_of_geofence'
                          ? tr('Di luar geofence', 'Outside geofence')
                          : detailRecord.clock_out_status
                            ? tr('Dalam geofence', 'Inside geofence')
                            : tr('Tidak ada data', 'No data')}
                      </Badge>
                    </div>
                    {formatDistance(detailRecord.clock_out_distance_meters) && (
                      <div className="mt-1 text-[10px] text-muted-foreground">
                        {tr('Jarak', 'Distance')}: {formatDistance(detailRecord.clock_out_distance_meters)}
                      </div>
                    )}
                    {detailRecord.clock_out_geofence_reason && (
                      <div className="mt-1 text-[10px] italic text-muted-foreground">"{detailRecord.clock_out_geofence_reason}"</div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-border p-3">
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">{tr('Sumber', 'Source')}</div>
                    <div className="mt-1 inline-flex items-center gap-1 font-semibold text-foreground">
                      {detailRecord.source === 'fingerprint' ? <ScanLine size={13} /> : <Smartphone size={13} />}
                      {sourceLabel(detailRecord.source)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">{tr('Geofence Kantor', 'Office Geofence')}</div>
                    <div className="mt-1 font-semibold text-foreground">
                      {detailRecord.branch_radius ? `${Math.round(Number(detailRecord.branch_radius))} m` : '-'}
                      {detailRecord.branch_name ? ` · ${detailRecord.branch_name}` : ''}
                    </div>
                  </div>
                </div>

                {(detailRecord.clock_in_lat || detailRecord.clock_out_lat) && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-[10px] font-bold uppercase text-muted-foreground">
                        {tr('Peta Lokasi Presensi', 'Attendance Location Map')}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                        <MapPin size={11} />
                        {detailRecord.clock_in_distance_meters !== null && detailRecord.clock_in_distance_meters !== undefined
                          ? `${formatDistance(detailRecord.clock_in_distance_meters)} ${tr('dari kantor', 'from office')}`
                          : tr('Jarak tidak tercatat', 'Distance not recorded')}
                      </div>
                    </div>
                    <LocationMap
                      lat={Number(detailRecord.clock_out_lat || detailRecord.clock_in_lat)}
                      lng={Number(detailRecord.clock_out_lng || detailRecord.clock_in_lng)}
                      office={
                        detailRecord.branch_lat && detailRecord.branch_lng
                          ? {
                              name: detailRecord.branch_name,
                              latitude: Number(detailRecord.branch_lat),
                              longitude: Number(detailRecord.branch_lng),
                              radius_meters: Number(detailRecord.branch_radius || 150),
                            }
                          : null
                      }
                      className="h-56 w-full overflow-hidden rounded-xl border border-border"
                    />
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                        {tr('Lokasi presensi', 'Attendance point')}
                      </span>
                      {detailRecord.branch_lat && (
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2.5 w-2.5 rounded-sm bg-blue-700" />
                          {detailRecord.branch_name || tr('Kantor', 'Office')}
                          {detailRecord.branch_radius ? ` (${Math.round(Number(detailRecord.branch_radius))} m)` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {(detailRecord.clock_in_lat || detailRecord.clock_out_lat) && (
                  <div className="rounded-xl border border-border p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">{tr('Koordinat GPS', 'GPS Coordinates')}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {detailRecord.clock_in_lat && detailRecord.clock_in_lng && (
                        <a
                          href={`https://www.google.com/maps?q=${detailRecord.clock_in_lat},${detailRecord.clock_in_lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 font-mono text-[10px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80"
                        >
                          <MapPin size={11} />
                          {tr('Masuk', 'In')}: {Number(detailRecord.clock_in_lat).toFixed(5)}, {Number(detailRecord.clock_in_lng).toFixed(5)}
                        </a>
                      )}
                      {detailRecord.clock_out_lat && detailRecord.clock_out_lng && (
                        <a
                          href={`https://www.google.com/maps?q=${detailRecord.clock_out_lat},${detailRecord.clock_out_lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 font-mono text-[10px] font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950/80"
                        >
                          <MapPin size={11} />
                          {tr('Pulang', 'Out')}: {Number(detailRecord.clock_out_lat).toFixed(5)}, {Number(detailRecord.clock_out_lng).toFixed(5)}
                        </a>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-2 text-[10px] font-bold uppercase text-muted-foreground">{tr('Bukti Selfie', 'Selfie Evidence')}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {detailRecord.clock_in_photo_key ? (
                      <a
                        href={`/api/attendance/${detailRecord.attendance_id}/photo?type=in&token=${getToken()}`}
                        target="_blank"
                        rel="noreferrer"
                        className="overflow-hidden rounded-xl border border-border"
                      >
                        <img
                          src={`/api/attendance/${detailRecord.attendance_id}/photo?type=in&token=${getToken()}`}
                          alt={tr('Foto masuk', 'Clock in photo')}
                          className="h-32 w-full object-cover"
                        />
                        <div className="bg-muted/40 px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                          {tr('Foto Masuk', 'Clock In Photo')}
                        </div>
                      </a>
                    ) : (
                      <div className="flex h-32 items-center justify-center rounded-xl bg-muted/40 text-[10px] text-muted-foreground">
                        {tr('Tidak ada foto masuk', 'No clock-in photo')}
                      </div>
                    )}
                    {detailRecord.clock_out_photo_key ? (
                      <a
                        href={`/api/attendance/${detailRecord.attendance_id}/photo?type=out&token=${getToken()}`}
                        target="_blank"
                        rel="noreferrer"
                        className="overflow-hidden rounded-xl border border-border"
                      >
                        <img
                          src={`/api/attendance/${detailRecord.attendance_id}/photo?type=out&token=${getToken()}`}
                          alt={tr('Foto pulang', 'Clock out photo')}
                          className="h-32 w-full object-cover"
                        />
                        <div className="bg-muted/40 px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                          {tr('Foto Pulang', 'Clock Out Photo')}
                        </div>
                      </a>
                    ) : (
                      <div className="flex h-32 items-center justify-center rounded-xl bg-muted/40 text-[10px] text-muted-foreground">
                        {tr('Tidak ada foto pulang', 'No clock-out photo')}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <DialogFooter className="bg-muted/30">
                <Button type="button" onClick={() => setDetailRecord(null)}>
                  {tr('Tutup', 'Close')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* FINGERPRINT MODAL */}
      <Dialog open={showFpModal} onOpenChange={setShowFpModal}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>{tr('Import Log Mesin Fingerprint (CSV)', 'Import Fingerprint Machine Log (CSV)')}</DialogTitle>
            <DialogDescription>
              {tr('Format:', 'Format:')} <code>NIK,YYYY-MM-DD,HH:MM:SS,in/out</code> {tr('per baris.', 'per line.')}
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 py-4">
            <Textarea
              rows={6}
              value={fpText}
              onChange={(e) => setFpText(e.target.value)}
              placeholder={"EMP001,2026-10-05,08:25:00,in\nEMP002,2026-10-05,08:35:00,in\nEMP001,2026-10-05,17:35:00,out"}
              className="font-mono text-xs"
            />
          </div>
          <DialogFooter className="bg-muted/30">
            <Button type="button" variant="outline" onClick={() => setShowFpModal(false)}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button type="button" onClick={handleImportFingerprint}>
              {tr('Impor Data', 'Import Data')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DELETE CONFIRMATION MODAL */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm p-0">
          {deleteTarget && (
            <>
              <div className="px-6 pt-6 pb-4 space-y-4">
                <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center mx-auto">
                  <Trash2 size={24} />
                </div>
                <div className="text-center">
                  <DialogTitle className="text-center">{tr('Hapus Data Presensi?', 'Delete Attendance Record?')}</DialogTitle>
                  <DialogDescription className="mt-1.5 text-center">
                    {tr('Apakah Anda yakin ingin menghapus data presensi karyawan', 'Are you sure you want to delete the attendance record for employee')}{' '}
                    <strong className="text-foreground">{deleteTarget.name}</strong> {tr('pada tanggal', 'on')}{' '}
                    <strong className="text-foreground">{deleteTarget.date}</strong>?
                  </DialogDescription>
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium mt-2">
                    {tr('Log jam masuk dan jam pulang karyawan untuk hari ini akan dibersihkan dari sistem.', "The employee's clock-in and clock-out logs for this day will be cleared from the system.")}
                  </p>
                </div>
              </div>
              <DialogFooter className="bg-muted/30">
                <Button
                  type="button"
                  variant="outline"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1"
                >
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="flex-1"
                >
                  {deleting ? tr('Menghapus...', 'Deleting...') : tr('Ya, Hapus', 'Yes, Delete')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
