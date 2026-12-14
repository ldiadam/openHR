import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GitBranch,
  Layers,
  Network,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch, formatRupiah } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { OrgChartView } from '../components/OrgChartView';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { confirmAction } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ApprovalScope,
  DEFAULT_LEVEL_BYPASS,
  DEFAULT_LEVEL_CAPABILITIES,
  EmployeeLevelDto,
  LevelBypassFlags,
  LevelCapabilities,
  LevelPresetDefinition,
  TaskAssignScope,
} from '../../../shared/levels';

interface SimulatedStep {
  step: string;
  label: string;
  status: 'required' | 'bypassed' | 'auto_approved';
  approverLevels: Array<{ id: string; code: string; name: string; rank: number; color: string }>;
  reason?: string;
}

const COLOR_SWATCHES = [
  '#64748B',
  '#0EA5E9',
  '#10B981',
  '#14B8A6',
  '#2563EB',
  '#F59E0B',
  '#EF4444',
  '#7C3AED',
];

export const LevelBuilder: React.FC = () => {
  const { lang } = useLanguage();
  const tr = (idText: string, enText: string) => (lang === 'en' ? enText : idText);

  const [levels, setLevels] = useState<EmployeeLevelDto[]>([]);
  const [presets, setPresets] = useState<LevelPresetDefinition[]>([]);
  const [activeTab, setActiveTab] = useState<'levels' | 'chart'>('levels');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Draft editor state
  const [draft, setDraft] = useState<{
    id?: string;
    code: string;
    name: string;
    rank: number;
    color: string;
    description: string;
    is_default: boolean;
    capabilities: LevelCapabilities;
    bypass: LevelBypassFlags;
  }>({
    code: '',
    name: '',
    rank: 10,
    color: '#2563EB',
    description: '',
    is_default: false,
    capabilities: { ...DEFAULT_LEVEL_CAPABILITIES },
    bypass: { ...DEFAULT_LEVEL_BYPASS },
  });

  // Simulator state
  const [simModule, setSimModule] = useState<'leave' | 'claims' | 'petty_cash' | 'overtime' | 'kasbon'>('leave');
  const [simAmount, setSimAmount] = useState<string>('2500000');
  const [simSteps, setSimSteps] = useState<SimulatedStep[]>([]);

  // Assign modal state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [allEmployees, setAllEmployees] = useState<any[]>([]);
  const [selectedEmpIds, setSelectedEmpIds] = useState<Set<string>>(new Set());

  const loadLevels = async (preferredId?: string) => {
    setLoading(true);
    try {
      const res = await apiFetch<{ levels: EmployeeLevelDto[]; presets: LevelPresetDefinition[] }>('/levels');
      const list = res.levels || [];
      setLevels(list);
      setPresets(res.presets || []);
      const nextId = preferredId && list.some((l) => l.id === preferredId) ? preferredId : list[0]?.id || null;
      setSelectedId(nextId);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memuat level', 'Failed to load levels'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLevels();
  }, []);

  const selectedLevel = useMemo(
    () => levels.find((l) => l.id === selectedId) || null,
    [levels, selectedId]
  );

  useEffect(() => {
    if (selectedLevel) {
      setDraft({
        id: selectedLevel.id,
        code: selectedLevel.code,
        name: selectedLevel.name,
        rank: selectedLevel.rank,
        color: selectedLevel.color || '#2563EB',
        description: selectedLevel.description || '',
        is_default: selectedLevel.is_default,
        capabilities: { ...DEFAULT_LEVEL_CAPABILITIES, ...selectedLevel.capabilities },
        bypass: { ...DEFAULT_LEVEL_BYPASS, ...selectedLevel.bypass },
      });
    }
  }, [selectedLevel]);

  useEffect(() => {
    if (!selectedId) {
      setSimSteps([]);
      return;
    }
    const amt = Number(simAmount);
    apiFetch<{ steps: SimulatedStep[] }>('/levels/simulate', {
      method: 'POST',
      body: JSON.stringify({
        levelId: selectedId,
        module: simModule,
        amount: Number.isFinite(amt) && amt > 0 ? amt : null,
      }),
    })
      .then((res) => setSimSteps(res.steps || []))
      .catch(() => setSimSteps([]));
  }, [selectedId, simModule, simAmount, levels]);

  const startNewLevel = () => {
    const maxRank = levels.reduce((m, l) => Math.max(m, l.rank), 0);
    setSelectedId(null);
    setDraft({
      id: undefined,
      code: `L${levels.length + 1}`,
      name: '',
      rank: maxRank + 10,
      color: COLOR_SWATCHES[levels.length % COLOR_SWATCHES.length],
      description: '',
      is_default: levels.length === 0,
      capabilities: { ...DEFAULT_LEVEL_CAPABILITIES },
      bypass: { ...DEFAULT_LEVEL_BYPASS },
    });
  };

  const handleSave = async () => {
    if (!draft.code.trim() || !draft.name.trim()) {
      toast.error(tr('Kode dan nama level wajib diisi', 'Level code and name are required'));
      return;
    }
    setSaving(true);
    try {
      if (draft.id) {
        const res = await apiFetch<{ level: EmployeeLevelDto }>(`/levels/${draft.id}`, {
          method: 'PUT',
          body: JSON.stringify(draft),
        });
        toast.success(tr('Level berhasil diperbarui', 'Level updated'));
        await loadLevels(res.level.id);
      } else {
        const res = await apiFetch<{ level: EmployeeLevelDto }>('/levels', {
          method: 'POST',
          body: JSON.stringify(draft),
        });
        toast.success(tr('Level baru dibuat', 'Level created'));
        await loadLevels(res.level.id);
      }
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menyimpan level', 'Failed to save level'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirmAction({
      title: tr('Hapus Level', 'Delete Level'),
      description: tr(
        'Hapus level ini? Karyawan terkait akan dilepas dari level ini.',
        'Delete this level? Assigned employees will be unassigned.'
      ),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      await apiFetch(`/levels/${id}`, { method: 'DELETE' });
      toast.success(tr('Level dihapus', 'Level deleted'));
      await loadLevels();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menghapus level', 'Failed to delete level'));
    } finally {
      setSaving(false);
    }
  };

  const handleApplyPreset = async (key: string) => {
    if (levels.length > 0) {
      const ok = await confirmAction({
        title: tr('Terapkan Preset', 'Apply Preset'),
        description: tr(
          'Terapkan preset ini? Level dengan kode sama akan diperbarui.',
          'Apply this preset? Existing levels with matching codes will be updated.'
        ),
        confirmLabel: tr('Terapkan', 'Apply'),
        cancelLabel: tr('Batal', 'Cancel'),
      });
      if (!ok) return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ levels: EmployeeLevelDto[] }>(`/levels/presets/${key}`, {
        method: 'POST',
        body: JSON.stringify({ replace: false }),
      });
      setLevels(res.levels || []);
      setSelectedId(res.levels?.[0]?.id || null);
      toast.success(tr('Preset level berhasil diterapkan', 'Level preset applied'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menerapkan preset', 'Failed to apply preset'));
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= levels.length) return;
    const copy = [...levels];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    const reordered = copy.map((lvl, idx) => ({ id: lvl.id, rank: (idx + 1) * 10 }));
    try {
      const res = await apiFetch<{ levels: EmployeeLevelDto[] }>('/levels/reorder', {
        method: 'POST',
        body: JSON.stringify({ items: reordered }),
      });
      setLevels(res.levels || []);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mengubah urutan', 'Failed to reorder levels'));
    }
  };

  const openAssignModal = async () => {
    if (!selectedId) return;
    setShowAssignModal(true);
    try {
      const res = await apiFetch<{ employees: any[] }>('/employees');
      const emps = res.employees || [];
      setAllEmployees(emps);
      setSelectedEmpIds(new Set(emps.filter((e: any) => e.level_id === selectedId).map((e: any) => e.id)));
    } catch {
      setAllEmployees([]);
    }
  };

  const handleSaveAssignments = async () => {
    if (!selectedId) return;
    setSaving(true);
    try {
      await apiFetch(`/levels/${selectedId}/assign`, {
        method: 'POST',
        body: JSON.stringify({ employeeIds: Array.from(selectedEmpIds) }),
      });
      setShowAssignModal(false);
      toast.success(tr('Karyawan berhasil ditetapkan ke level ini', 'Employees assigned to level'));
      await loadLevels(selectedId);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menetapkan karyawan', 'Failed to assign employees'));
    } finally {
      setSaving(false);
    }
  };

  const updateCap = <K extends keyof LevelCapabilities>(key: K, value: LevelCapabilities[K]) => {
    setDraft((prev) => ({
      ...prev,
      capabilities: { ...prev.capabilities, [key]: value },
    }));
  };

  const updateBypass = (key: keyof LevelBypassFlags, value: boolean) => {
    setDraft((prev) => ({
      ...prev,
      bypass: { ...prev.bypass, [key]: value },
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
            <Layers size={14} />
            <span>{tr('Arsitektur Organisasi', 'Organization Builder')}</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground mt-1">
            {tr('Visual Employee Level Builder', 'Visual Employee Level Builder')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {tr(
              'Rancang hierarki level karyawan, wewenang persetujuan, TMS, dan opsi bypass secara visual.',
              'Visually configure employee hierarchy tiers, approval authority, TMS rules, and bypass flags.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList>
              <TabsTrigger value="levels" className="gap-1.5">
                <Layers size={14} />
                <span>{tr('Level Builder', 'Level Builder')}</span>
              </TabsTrigger>
              <TabsTrigger value="chart" className="gap-1.5">
                <Network size={14} />
                <span>{tr('Bagan Organisasi', 'Org Chart')}</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {activeTab === 'levels' && (
            <Button onClick={startNewLevel} size="sm">
              <Plus size={15} />
              <span>{tr('Tambah Level', 'New Level')}</span>
            </Button>
          )}
        </div>
      </div>

      {activeTab === 'chart' ? (
        <OrgChartView />
      ) : (
        <>
          {/* 1-Click Presets (only shown when no levels are configured yet) */}
          {!loading && levels.length === 0 && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  <Sparkles size={14} className="text-amber-500" />
                  <span>{tr('Template Hierarki Cepat (Open Source Presets)', 'Quick Hierarchy Presets')}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {presets.map((preset) => (
                    <Button
                      key={preset.key}
                      type="button"
                      variant="outline"
                      onClick={() => handleApplyPreset(preset.key)}
                      disabled={saving}
                      className="h-auto flex-col items-start whitespace-normal text-left p-3.5 rounded-xl hover:border-primary hover:bg-primary/5"
                    >
                      <div className="font-semibold text-sm text-foreground">{preset.name}</div>
                      <div className="text-xs font-normal text-muted-foreground mt-0.5">{preset.description}</div>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Main Split: Ladder (left) + Inspector (right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Hierarchy Tier Ladder */}
            <Card className="lg:col-span-5">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
                    {tr('Tangga Hierarki (Rank)', 'Hierarchy Ladder (Rank)')}
                  </h2>
                  <span className="text-xs text-muted-foreground">{levels.length} levels</span>
                </div>

                {loading ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">{tr('Memuat...', 'Loading...')}</div>
                ) : levels.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
                    {tr(
                      'Belum ada level. Pilih preset di atas atau klik "Tambah Level".',
                      'No levels yet. Pick a preset above or click "New Level".'
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {levels.map((lvl, idx) => {
                      const isSelected = lvl.id === selectedId;
                      const bypassCount = Object.values(lvl.bypass).filter(Boolean).length;
                      return (
                        <div
                          key={lvl.id}
                          onClick={() => setSelectedId(lvl.id)}
                          className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                            isSelected
                              ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                              : 'border-border hover:bg-muted/30 bg-card'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-3 h-8 rounded-full shrink-0"
                                style={{ backgroundColor: lvl.color || '#2563EB' }}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <Badge variant="secondary" className="px-1.5 py-0.5 text-[11px]">
                                    {lvl.code}
                                  </Badge>
                                  <span className="font-semibold text-sm text-foreground truncate">{lvl.name}</span>
                                  {lvl.is_default && (
                                    <Badge variant="success" className="px-1.5 py-0.5 text-[10px]">
                                      DEFAULT
                                    </Badge>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                                  <span>Rank {lvl.rank}</span>
                                  <span className="inline-flex items-center gap-1">
                                    <Users size={12} /> {lvl.employee_count ?? 0}
                                  </span>
                                  {bypassCount > 0 && (
                                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                                      <ShieldAlert size={12} /> {bypassCount} bypass
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => handleMove(idx, -1)}
                                disabled={idx === 0}
                                className="h-7 w-7"
                                title="Move up"
                              >
                                <ArrowUp size={14} />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => handleMove(idx, 1)}
                                disabled={idx === levels.length - 1}
                                className="h-7 w-7"
                                title="Move down"
                              >
                                <ArrowDown size={14} />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Right: Level Inspector & Live Flow Simulator */}
            <div className="lg:col-span-7 space-y-6">
              <Card>
                <CardContent className="p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <h2 className="text-base font-bold text-foreground">
                        {draft.id ? tr(`Edit Level: ${draft.name}`, `Edit Level: ${draft.name}`) : tr('Buat Level Baru', 'Create New Level')}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {tr('Atur identitas, wewenang approval, TMS, dan bypass.', 'Configure identity, approval authority, TMS, and bypasses.')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {draft.id && (
                        <>
                          <Button type="button" variant="outline" size="sm" onClick={openAssignModal}>
                            <UserPlus size={14} />
                            <span>{tr('Tetapkan Karyawan', 'Assign Staff')}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => handleDelete(draft.id!)}
                            className="h-8 w-8 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Identity */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <Label className="block text-xs font-semibold text-muted-foreground mb-1">{tr('Kode', 'Code')}</Label>
                      <Input
                        value={draft.code}
                        onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
                        placeholder="MGR"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="block text-xs font-semibold text-muted-foreground mb-1">{tr('Nama Level', 'Level Name')}</Label>
                      <Input
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        placeholder="Manager"
                      />
                    </div>
                    <div>
                      <Label className="block text-xs font-semibold text-muted-foreground mb-1">{tr('Rank (Urutan)', 'Rank')}</Label>
                      <Input
                        type="number"
                        value={draft.rank}
                        onChange={(e) => setDraft({ ...draft, rank: Number(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="block text-xs font-semibold text-muted-foreground mb-1">{tr('Warna Badge', 'Badge Color')}</Label>
                      <div className="flex items-center gap-2 pt-1">
                        {COLOR_SWATCHES.map((c) => (
                          <Button
                            key={c}
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setDraft({ ...draft, color: c })}
                            className={`h-6 w-6 rounded-full p-0 border-2 ${
                              draft.color === c ? 'border-foreground scale-110' : 'border-transparent'
                            }`}
                            style={{ backgroundColor: c }}
                            aria-label={c}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label className="block text-xs font-semibold text-muted-foreground mb-1">{tr('Deskripsi', 'Description')}</Label>
                    <Input
                      value={draft.description}
                      onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                      placeholder={tr('Ringkasan wewenang level ini...', 'Short summary of responsibilities...')}
                    />
                  </div>

                  {/* Approval Capabilities */}
                  <div className="space-y-3 pt-2 border-t border-border">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <ShieldCheck size={14} className="text-emerald-600" />
                      <span>{tr('Wewenang Persetujuan (Approval)', 'Approval Authority')}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {(
                        [
                          ['can_approve_leave', tr('Approve Cuti', 'Approve Leave')],
                          ['can_approve_overtime', tr('Approve Lembur', 'Approve Overtime')],
                          ['can_approve_claims', tr('Approve Klaim', 'Approve Claims')],
                          ['can_approve_petty_cash', tr('Approve Petty Cash', 'Approve Petty Cash')],
                          ['can_approve_kasbon', tr('Approve Kasbon', 'Approve Kasbon')],
                        ] as const
                      ).map(([key, label]) => (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-muted/20 text-xs font-medium text-foreground"
                        >
                          <span>{label}</span>
                          <Switch
                            checked={draft.capabilities[key]}
                            onCheckedChange={(checked) => updateCap(key, checked)}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <Label className="block text-xs font-semibold text-muted-foreground mb-1">
                          {tr('Cakupan Approval', 'Approval Scope')}
                        </Label>
                        <Select
                          value={draft.capabilities.approval_scope}
                          onValueChange={(v) => updateCap('approval_scope', v as ApprovalScope)}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="direct_reports">{tr('Bawahan Langsung', 'Direct Reports')}</SelectItem>
                            <SelectItem value="department">{tr('Satu Departemen', 'Department')}</SelectItem>
                            <SelectItem value="branch">{tr('Satu Cabang', 'Branch')}</SelectItem>
                            <SelectItem value="company">{tr('Seluruh Perusahaan', 'Company-Wide')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="block text-xs font-semibold text-muted-foreground mb-1">
                          {tr('Batas Maks Klaim (Rp)', 'Max Claim Limit (Rp)')}
                        </Label>
                        <Input
                          type="number"
                          value={draft.capabilities.max_claim_approval_amount ?? ''}
                          onChange={(e) =>
                            updateCap('max_claim_approval_amount', e.target.value ? Number(e.target.value) : null)
                          }
                          placeholder={tr('Tak terbatas', 'Unlimited')}
                        />
                      </div>
                      <div>
                        <Label className="block text-xs font-semibold text-muted-foreground mb-1">
                          {tr('Batas Maks Petty Cash (Rp)', 'Max Petty Cash (Rp)')}
                        </Label>
                        <Input
                          type="number"
                          value={draft.capabilities.max_petty_cash_approval_amount ?? ''}
                          onChange={(e) =>
                            updateCap('max_petty_cash_approval_amount', e.target.value ? Number(e.target.value) : null)
                          }
                          placeholder={tr('Tak terbatas', 'Unlimited')}
                        />
                      </div>
                    </div>
                  </div>

                  {/* TMS Authority */}
                  <div className="space-y-3 pt-2 border-t border-border">
                    <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      {tr('Wewenang Tugas (TMS)', 'Task Management (TMS) Authority')}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <Label className="block text-xs font-semibold text-muted-foreground mb-1">
                          {tr('Boleh Menugaskan Tugas Ke', 'Can Assign Tasks To')}
                        </Label>
                        <Select
                          value={draft.capabilities.can_assign_tasks_to}
                          onValueChange={(v) => updateCap('can_assign_tasks_to', v as TaskAssignScope)}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">{tr('Tidak Bisa Menugaskan', 'None')}</SelectItem>
                            <SelectItem value="lower_rank">{tr('Rank Lebih Rendah', 'Lower Rank Only')}</SelectItem>
                            <SelectItem value="same_or_lower_rank">{tr('Rank Sama atau Lebih Rendah', 'Same or Lower Rank')}</SelectItem>
                            <SelectItem value="all">{tr('Semua Level', 'All Levels')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex flex-col justify-end gap-2">
                        <div className="flex items-center justify-between gap-2 text-xs font-medium text-foreground">
                          <span>{tr('Menugaskan atas nama atasan (On Behalf)', 'Assign tasks on behalf of upper')}</span>
                          <Switch
                            checked={draft.capabilities.can_assign_on_behalf}
                            onCheckedChange={(checked) => updateCap('can_assign_on_behalf', checked)}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs font-medium text-foreground">
                          <span>{tr('Lihat semua tugas tim/perusahaan', 'View all tasks')}</span>
                          <Switch
                            checked={draft.capabilities.can_view_all_tasks}
                            onCheckedChange={(checked) => updateCap('can_view_all_tasks', checked)}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs font-medium text-foreground">
                          <span>{tr('Paksa tutup tugas tanpa review', 'Force-close tasks')}</span>
                          <Switch
                            checked={draft.capabilities.can_force_close_tasks}
                            onCheckedChange={(checked) => updateCap('can_force_close_tasks', checked)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bypass Switches */}
                  <div className="space-y-3 pt-2 border-t border-border">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      <ShieldAlert size={14} />
                      <span>{tr('Opsi Bypass (Pengecualian Level)', 'Bypass Options')}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                      {(
                        [
                          ['bypass_approval_chain', tr('Bypass Rantai Approval (Auto-Approve)', 'Bypass Approval Chain (Auto-Approve)')],
                          ['bypass_leave_admin_check', tr('Lewati Cek Admin Cuti', 'Skip Leave Admin Check')],
                          ['bypass_leave_dept_head', tr('Lewati Persetujuan Dept Head Cuti', 'Skip Leave Dept Head')],
                          ['bypass_leave_management', tr('Lewati Persetujuan Manajemen Cuti', 'Skip Leave Management')],
                          ['bypass_task_approval', tr('Tutup Tugas TMS Tanpa Approval', 'Bypass TMS Task Approval')],
                          ['bypass_geofence', tr('Bypass Geofence GPS Presensi', 'Bypass GPS Geofence')],
                          ['bypass_claim_cutoff', tr('Bypass Batas Tanggal Cutoff Klaim', 'Bypass Claim Cutoff')],
                          ['bypass_petty_cash_limit', tr('Bypass Limit Petty Cash', 'Bypass Petty Cash Limit')],
                        ] as const
                      ).map(([key, label]) => (
                        <div key={key} className="flex items-center justify-between gap-2 text-xs font-medium text-foreground">
                          <span>{label}</span>
                          <Switch
                            checked={draft.bypass[key]}
                            onCheckedChange={(checked) => updateBypass(key, checked)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button onClick={handleSave} disabled={saving}>
                      {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Level', 'Save Level')}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Live Approval Flow Preview */}
              {selectedId && (
                <Card>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <GitBranch size={16} className="text-primary" />
                        <h3 className="text-sm font-bold text-foreground">
                          {tr('Simulasi Alur Approval', 'Live Approval Flow Preview')}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <Select value={simModule} onValueChange={(v) => setSimModule(v as any)}>
                          <SelectTrigger className="h-8 w-[140px] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="leave">Leave</SelectItem>
                            <SelectItem value="claims">Claims</SelectItem>
                            <SelectItem value="petty_cash">Petty Cash</SelectItem>
                            <SelectItem value="overtime">Overtime</SelectItem>
                            <SelectItem value="kasbon">Kasbon</SelectItem>
                          </SelectContent>
                        </Select>
                        {(simModule === 'claims' || simModule === 'petty_cash') && (
                          <Input
                            type="number"
                            value={simAmount}
                            onChange={(e) => setSimAmount(e.target.value)}
                            className="h-8 w-28 text-xs"
                            placeholder="Amount"
                          />
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      {simSteps.map((s) => (
                        <div
                          key={s.step}
                          className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                            s.status === 'auto_approved'
                              ? 'bg-purple-500/10 border-purple-500/20'
                              : s.status === 'bypassed'
                                ? 'bg-amber-500/10 border-amber-500/20'
                                : 'bg-muted/30 border-border'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                              <CheckCircle2
                                size={14}
                                className={
                                  s.status === 'auto_approved'
                                    ? 'text-purple-600 dark:text-purple-400'
                                    : s.status === 'bypassed'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                }
                              />
                              <span>{s.label}</span>
                              <Badge variant="outline" className="uppercase text-[10px]">
                                {s.status}
                              </Badge>
                            </div>
                            {s.reason && <p className="text-[11px] text-muted-foreground mt-0.5">{s.reason}</p>}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {s.approverLevels.map((a) => (
                              <span
                                key={a.id}
                                className="px-2 py-0.5 rounded-full text-[11px] font-semibold text-white"
                                style={{ backgroundColor: a.color }}
                              >
                                {a.code} · {a.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    {simModule === 'claims' && Number(simAmount) > 0 && (
                      <p className="text-[11px] text-muted-foreground">
                        Simulated amount: {formatRupiah(Number(simAmount))}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          {/* Assign Employees Modal */}
          <Dialog open={showAssignModal} onOpenChange={(next) => !next && setShowAssignModal(false)}>
            <DialogContent className="max-w-lg max-h-[80vh] p-0">
              <DialogHeader>
                <DialogTitle>
                  {tr(`Tetapkan Karyawan ke ${draft.name}`, `Assign Staff to ${draft.name}`)}
                </DialogTitle>
              </DialogHeader>
              <div className="p-4 overflow-y-auto space-y-2 flex-1">
                {allEmployees.map((emp) => {
                  const checked = selectedEmpIds.has(emp.id);
                  return (
                    <div
                      key={emp.id}
                      onClick={() => {
                        const next = new Set(selectedEmpIds);
                        if (checked) next.delete(emp.id);
                        else next.add(emp.id);
                        setSelectedEmpIds(next);
                      }}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-border cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-3">
                        <Switch
                          checked={checked}
                          onCheckedChange={(val) => {
                            const next = new Set(selectedEmpIds);
                            if (val) next.add(emp.id);
                            else next.delete(emp.id);
                            setSelectedEmpIds(next);
                          }}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div>
                          <div className="text-sm font-semibold text-foreground">{emp.full_name}</div>
                          <div className="text-xs text-muted-foreground">
                            {emp.nik} · {emp.job_title}
                          </div>
                        </div>
                      </div>
                      {emp.level_code && (
                        <Badge variant="secondary">{emp.level_code}</Badge>
                      )}
                    </div>
                  );
                })}
              </div>
              <DialogFooter className="bg-muted/30">
                <Button type="button" variant="outline" onClick={() => setShowAssignModal(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="button" onClick={handleSaveAssignments} disabled={saving}>
                  {tr('Simpan Penugasan', 'Save Assignments')}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
};
