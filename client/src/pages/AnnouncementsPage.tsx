import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Megaphone, Plus, Pin, CheckCircle2, Paperclip, Pencil, Trash2, Search, Users, Upload } from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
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
import { confirmAction } from '@/components/ui/confirm-dialog';

export const AnnouncementsPage: React.FC = () => {
  const { user } = useAuth();
  const { tr } = useLanguage();
  const canManage = user?.role === 'owner_admin' || user?.role === 'manager';

  const [items, setItems] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState('');
  const [search, setSearch] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<'memo' | 'policy' | 'sop' | 'holiday'>('memo');
  const [targetScope, setTargetScope] = useState<'all' | 'department' | 'branch'>('all');
  const [targetId, setTargetId] = useState('');
  const [requireAck, setRequireAck] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [expiresAt, setExpiresAt] = useState('');
  const [file, setFile] = useState<File | null>(null);

  // Ack breakdown modal
  const [ackDetail, setAckDetail] = useState<{ announcement: any; acked: any[]; pending: any[] } | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    if (type === 'ok') toast.success(text);
    else toast.error(text);
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/announcements');
      setItems(res.announcements || []);
      setTotalEmployees(res.totalActiveEmployees || 0);
      setDepartments(res.departments || []);
      setBranches(res.branches || []);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (catFilter && it.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!`${it.title} ${it.body}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [items, catFilter, search]);

  const openNew = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setCategory('memo');
    setTargetScope('all');
    setTargetId('');
    setRequireAck(false);
    setPinned(false);
    setExpiresAt('');
    setFile(null);
    setShowCreate(true);
  };

  const openEdit = (item: any) => {
    setEditingId(item.id);
    setTitle(item.title || '');
    setBody(item.body || '');
    setCategory(item.category || 'memo');
    setTargetScope(item.target_scope || 'all');
    setTargetId(item.target_id || '');
    setRequireAck(Boolean(item.require_ack));
    setPinned(Boolean(item.pinned));
    setExpiresAt(item.expires_at || '');
    setFile(null);
    setShowCreate(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    if (targetScope !== 'all' && !targetId) {
      flash('err', tr('Pilih target penerima terlebih dahulu.', 'Please select a target audience.'));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        body: body.trim(),
        category,
        target_scope: targetScope,
        target_id: targetScope === 'all' ? null : targetId || null,
        require_ack: requireAck,
        pinned,
        expires_at: expiresAt || null,
      };
      let resId = editingId;
      if (editingId) {
        await apiFetch(`/announcements/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        flash('ok', tr('Pengumuman diperbarui.', 'Announcement updated.'));
      } else {
        const created = await apiFetch('/announcements', { method: 'POST', body: JSON.stringify(payload) });
        resId = created.id;
        flash('ok', tr('Pengumuman berhasil diterbitkan.', 'Announcement published.'));
      }
      if (file && resId) {
        const fd = new FormData();
        fd.append('file', file);
        const token = getToken();
        await fetch(`/api/announcements/${resId}/attachment`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: fd,
        });
      }
      setShowCreate(false);
      await load();
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAck = async (id: string) => {
    try {
      await apiFetch(`/announcements/${id}/ack`, { method: 'POST' });
      flash('ok', tr('Terima kasih, konfirmasi baca tercatat.', 'Acknowledged.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const openAckBreakdown = async (id: string) => {
    try {
      const res = await apiFetch(`/announcements/${id}/acks`);
      setAckDetail(res);
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirmAction({
      title: tr('Hapus Pengumuman', 'Delete Announcement'),
      description: tr('Hapus pengumuman ini?', 'Delete this announcement?'),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/announcements/${id}`, { method: 'DELETE' });
      flash('ok', tr('Pengumuman dihapus.', 'Announcement deleted.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const catVariant = (cat: string): 'info' | 'secondary' | 'warning' | 'success' => {
    if (cat === 'sop') return 'warning';
    if (cat === 'holiday') return 'success';
    if (cat === 'policy') return 'secondary';
    return 'info';
  };

  const pendingMyAck = items.filter((i) => i.require_ack && !i.acknowledged).length;

  return (
    <EssSubpageShell
      title={tr('Pengumuman', 'Announcements')}
      subtitle={tr('Memo & kebijakan perusahaan', 'Company memos & policies')}
    >
      <div className="mx-auto max-w-5xl space-y-4">
        {!window.location.pathname.startsWith('/app/') && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-lg font-black text-foreground">
                <Megaphone size={20} className="text-primary" />
                {tr('Pengumuman & Kebijakan', 'Announcements & Policies')}
              </h1>
              <p className="text-xs text-muted-foreground">
                {tr('Memo perusahaan, SOP, kebijakan HR, dan pelacakan konfirmasi baca.', 'Company memos, SOPs, HR policies, and read-acknowledgment tracking.')}
              </p>
            </div>
            {canManage && (
              <Button type="button" onClick={openNew}>
                <Plus size={15} /> {tr('Buat Pengumuman', 'New Announcement')}
              </Button>
            )}
          </div>
        )}

        {/* KPI Summary */}
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="p-3.5">
              <div className="text-[11px] font-semibold text-muted-foreground">{tr('Total Aktif', 'Total Notices')}</div>
              <div className="mt-1 text-xl font-black text-foreground">{items.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3.5">
              <div className="text-[11px] font-semibold text-amber-600">{tr('Disematkan', 'Pinned')}</div>
              <div className="mt-1 text-xl font-black text-amber-600">{items.filter((i) => i.pinned).length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3.5">
              <div className="text-[11px] font-semibold text-blue-600">{tr('Perlu Konfirmasi', 'Pending My Ack')}</div>
              <div className="mt-1 text-xl font-black text-blue-600">{pendingMyAck}</div>
            </CardContent>
          </Card>
        </div>

        {/* Search & Category Filter */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Cari pengumuman...', 'Search announcements...')}
              className="pl-9 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {['', 'memo', 'policy', 'sop', 'holiday'].map((cat) => (
              <Button
                key={cat || 'all'}
                type="button"
                size="sm"
                variant={catFilter === cat ? 'default' : 'outline'}
                onClick={() => setCatFilter(cat)}
                className="text-[11px] uppercase"
              >
                {cat || tr('Semua', 'All')}
              </Button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-4 space-y-2">
                  <div className="h-4 w-1/3 rounded bg-muted" />
                  <div className="h-3 w-full rounded bg-muted/60" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="p-10 text-center text-xs text-muted-foreground">
              {tr('Belum ada pengumuman.', 'No announcements found.')}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => (
              <Card key={item.id}>
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {Boolean(item.pinned) && (
                          <Badge variant="warning" className="gap-1 text-[10px]">
                            <Pin size={10} /> Pinned
                          </Badge>
                        )}
                        <Badge variant={catVariant(item.category)} className="text-[10px] uppercase">
                          {item.category}
                        </Badge>
                        {item.target_scope !== 'all' && (
                          <Badge variant="secondary" className="text-[10px] uppercase">
                            {item.target_scope}
                          </Badge>
                        )}
                        <span className="text-[10px] text-muted-foreground">
                          {item.publisher_name || 'HR'} · {String(item.published_at || '').slice(0, 10)}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={() => openEdit(item)} title={tr('Ubah', 'Edit')}>
                          <Pencil size={14} />
                        </Button>
                        <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(item.id)} title={tr('Hapus', 'Delete')}>
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    )}
                  </div>

                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">{item.body}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.attachment_url && (
                        <Button asChild variant="outline" size="sm" className="h-7 px-2.5 text-[11px]">
                          <a
                            href={`${item.attachment_url}?token=${encodeURIComponent(getToken() || '')}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <Paperclip size={11} />
                            {item.attachment_name || 'Attachment'}
                          </a>
                        </Button>
                      )}
                      {canManage && Boolean(item.require_ack) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2.5 text-[11px]"
                          onClick={() => openAckBreakdown(item.id)}
                        >
                          <Users size={11} />
                          {tr('Konfirmasi baca', 'Read tracker')}: <strong>{item.ack_count}</strong> / {totalEmployees}
                        </Button>
                      )}
                    </div>

                    {Boolean(item.require_ack) && user?.employeeId && (
                      item.acknowledged ? (
                        <Badge variant="success" className="gap-1 px-2.5 py-1">
                          <CheckCircle2 size={12} /> {tr('Sudah Dibaca', 'Acknowledged')}
                        </Badge>
                      ) : (
                        <Button type="button" size="sm" onClick={() => handleAck(item.id)}>
                          <CheckCircle2 size={12} /> {tr('Tandai Sudah Dibaca', 'Acknowledge')}
                        </Button>
                      )
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Create / Edit Announcement Dialog */}
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingId ? tr('Ubah Pengumuman', 'Edit Announcement') : tr('Pengumuman Baru', 'New Announcement')}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-4 text-xs">
                <div className="space-y-1">
                  <Label>{tr('Judul', 'Title')} *</Label>
                  <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Kategori', 'Category')}</Label>
                    <Select value={category} onValueChange={(v) => setCategory(v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="memo">Memo</SelectItem>
                        <SelectItem value="policy">Policy</SelectItem>
                        <SelectItem value="sop">SOP</SelectItem>
                        <SelectItem value="holiday">Holiday</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Target Penerima', 'Target Audience')}</Label>
                    <Select value={targetScope} onValueChange={(v) => { setTargetScope(v as any); setTargetId(''); }}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{tr('Semua Karyawan', 'All Employees')}</SelectItem>
                        <SelectItem value="department">{tr('Departemen Tertentu', 'Specific Department')}</SelectItem>
                        <SelectItem value="branch">{tr('Cabang Tertentu', 'Specific Branch')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {targetScope !== 'all' && (
                  <div className="space-y-1">
                    <Label>{tr('Pilih Target', 'Select Target')}</Label>
                    <Select value={targetId || '__none__'} onValueChange={(v) => setTargetId(v === '__none__' ? '' : v)}>
                      <SelectTrigger>
                        <SelectValue placeholder={tr('Pilih target...', 'Select target...')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">{tr('Pilih target...', 'Select target...')}</SelectItem>
                        {(targetScope === 'department' ? departments : branches).map((t) => (
                          <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Lampiran (PDF/Dokumen)', 'Attachment')}</Label>
                    <div className="flex items-center gap-2">
                      <Button asChild type="button" variant="outline" size="sm" className="w-full justify-start">
                        <label className="cursor-pointer truncate">
                          <Upload size={13} />
                          <span className="truncate">{file ? file.name : tr('Pilih File', 'Choose File')}</span>
                          <input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                        </label>
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Kedaluwarsa (Opsional)', 'Expires On')}</Label>
                    <DatePicker value={expiresAt} onChange={setExpiresAt} placeholder="-" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>{tr('Isi Pengumuman', 'Content')} *</Label>
                  <Textarea required rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
                </div>
                <div className="flex flex-wrap gap-5 pt-1">
                  <div className="flex items-center gap-2">
                    <Switch id="ann-require-ack" checked={requireAck} onCheckedChange={setRequireAck} />
                    <Label htmlFor="ann-require-ack" className="cursor-pointer">
                      {tr('Wajib konfirmasi baca', 'Require read acknowledgment')}
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch id="ann-pinned" checked={pinned} onCheckedChange={setPinned} />
                    <Label htmlFor="ann-pinned" className="cursor-pointer">
                      {tr('Sematkan di atas', 'Pin to top')}
                    </Label>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Who Read / Who Hasn't Dialog */}
        <Dialog open={Boolean(ackDetail)} onOpenChange={(open) => !open && setAckDetail(null)}>
          <DialogContent className="max-w-2xl">
            {ackDetail && (
              <>
                <DialogHeader>
                  <DialogTitle>{ackDetail.announcement.title}</DialogTitle>
                  <DialogDescription>
                    {ackDetail.acked.length} {tr('sudah membaca', 'acknowledged')} · {ackDetail.pending.length} {tr('belum membaca', 'pending')}
                  </DialogDescription>
                </DialogHeader>
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-1.5">
                      <div className="font-bold text-emerald-700 dark:text-emerald-400">{tr('Sudah Membaca', 'Acknowledged')} ({ackDetail.acked.length})</div>
                      {ackDetail.acked.map((e) => (
                        <div key={e.id} className="flex justify-between text-[11px] text-foreground">
                          <span>{e.full_name}</span>
                          <span className="text-muted-foreground">{String(e.acknowledged_at || '').slice(0, 10)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 space-y-1.5">
                      <div className="font-bold text-destructive">{tr('Belum Membaca', 'Pending')} ({ackDetail.pending.length})</div>
                      {ackDetail.pending.map((e) => (
                        <div key={e.id} className="text-[11px] text-foreground">{e.full_name} ({e.department_name || '-'})</div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </EssSubpageShell>
  );
};
