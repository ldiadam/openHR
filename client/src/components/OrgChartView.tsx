import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  GitFork,
  Network,
  Save,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export type HierarchyMode = 'single_manager' | 'department_head' | 'multi_tier';

interface OrgNode {
  id: string;
  nik: string;
  full_name: string;
  job_title: string;
  department_id: string | null;
  department_name: string | null;
  branch_name: string | null;
  manager_id: string | null;
  effective_manager_id: string | null;
  level_id: string | null;
  level_code: string | null;
  level_name: string | null;
  level_rank: number | null;
  level_color: string | null;
  user_role: string | null;
  children: OrgNode[];
}

const TreeNodeCard: React.FC<{
  node: OrgNode;
  depth?: number;
}> = ({ node, depth = 0 }) => {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children && node.children.length > 0;
  const accentColor = node.level_color || (depth === 0 ? '#2563EB' : '#64748B');

  return (
    <div className="flex flex-col items-center">
      {/* Node Card */}
      <div
        className="relative w-56 rounded-xl bg-card border border-border shadow-sm hover:shadow-md transition-shadow p-3 text-left"
        style={{ borderTopWidth: 4, borderTopColor: accentColor }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-bold text-xs text-foreground truncate">{node.full_name}</div>
            <div className="text-[11px] text-muted-foreground truncate">{node.job_title || '-'}</div>
          </div>
          {node.level_code && (
            <span
              className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold text-white"
              style={{ backgroundColor: accentColor }}
              title={node.level_name || node.level_code}
            >
              {node.level_code}
            </span>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between gap-1 text-[10px] text-muted-foreground">
          <span className="truncate">{node.department_name || '-'}</span>
          {hasChildren && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setExpanded((e) => !e)}
              className="h-5 gap-0.5 px-1.5 py-0 text-[10px] shrink-0"
            >
              {expanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
              <span>{node.children.length}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Connector + Children */}
      {hasChildren && expanded && (
        <>
          <div className="w-px h-5 bg-border" />
          <div className="relative flex items-start justify-center gap-4 pt-4">
            {node.children.length > 1 && (
              <div
                className="absolute top-0 h-px bg-border"
                style={{ left: '14%', right: '14%' }}
              />
            )}
            {node.children.map((child) => (
              <div key={child.id} className="relative flex flex-col items-center">
                <div className="w-px h-4 bg-border -mt-4" />
                <TreeNodeCard node={child} depth={depth + 1} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export const OrgChartView: React.FC = () => {
  const { lang } = useLanguage();
  const tr = (idText: string, enText: string) => (lang === 'en' ? enText : idText);

  const [mode, setMode] = useState<HierarchyMode>('department_head');
  const [primaryManagerId, setPrimaryManagerId] = useState<string>('');
  const [departments, setDepartments] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [tree, setTree] = useState<OrgNode[]>([]);
  const [deptManagers, setDeptManagers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadHierarchy = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        config: { hierarchy_mode: HierarchyMode; primary_manager_id: string | null };
        departments: any[];
        employees: any[];
        tree: OrgNode[];
      }>('/levels/hierarchy');

      setMode(res.config?.hierarchy_mode || 'department_head');
      setPrimaryManagerId(res.config?.primary_manager_id || '');
      setDepartments(res.departments || []);
      setEmployees(res.employees || []);
      setTree(res.tree || []);

      const map: Record<string, string> = {};
      for (const d of res.departments || []) {
        map[d.id] = d.manager_id || '';
      }
      setDeptManagers(map);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memuat bagan organisasi', 'Failed to load org chart'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHierarchy();
  }, []);

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      const res = await apiFetch<{ tree: OrgNode[] }>('/levels/hierarchy', {
        method: 'PUT',
        body: JSON.stringify({
          hierarchy_mode: mode,
          primary_manager_id: primaryManagerId || null,
          departmentManagers: departments.map((d) => ({
            id: d.id,
            manager_id: deptManagers[d.id] || null,
          })),
        }),
      });
      setTree(res.tree || []);
      toast.success(tr('Struktur & bagan organisasi diperbarui', 'Hierarchy & org chart updated'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menyimpan struktur', 'Failed to save hierarchy'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Picker */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-foreground">
                {tr('Model Hierarki Perusahaan', 'Company Hierarchy Model')}
              </h2>
              <p className="text-xs text-muted-foreground">
                {tr(
                  'Pilih bagaimana atasan/penyetuju ditentukan: satu manajer untuk semua, per departemen, atau pohon pelaporan bertingkat.',
                  'Choose how managers are resolved: one manager for all, per-department heads, or a multi-tier reporting tree.'
                )}
              </p>
            </div>
            <Button onClick={handleSaveConfig} disabled={saving} size="sm">
              <Save size={15} />
              <span>{saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan & Perbarui Bagan', 'Save & Refresh Chart')}</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              [
                {
                  key: 'single_manager',
                  icon: UserCheck,
                  title: tr('1 Manajer (Semua Karyawan)', '1 Manager (Company-Wide)'),
                  desc: tr(
                    'Cocok untuk tim ramping di mana 1 manajer utama membawahi seluruh karyawan.',
                    'Best for lean teams where one primary manager oversees everyone.'
                  ),
                },
                {
                  key: 'department_head',
                  icon: Building2,
                  title: tr('Manajer Per Departemen', 'Department Managers'),
                  desc: tr(
                    'Setiap departemen memiliki Kepala Departemen (plus fallback jika belum diisi).',
                    'Each department has its own Department Head (with optional fallback).'
                  ),
                },
                {
                  key: 'multi_tier',
                  icon: GitFork,
                  title: tr('Hierarki Bertingkat (Multi-Tier)', 'Multi-Tier Reporting Tree'),
                  desc: tr(
                    'Mengikuti atasan langsung tiap karyawan + rank level secara bertingkat.',
                    'Follows each employee direct manager_id + level rank recursively.'
                  ),
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = mode === item.key;
              return (
                <Button
                  key={item.key}
                  type="button"
                  variant="outline"
                  onClick={() => setMode(item.key)}
                  className={`h-auto flex-col items-start whitespace-normal text-left p-4 rounded-xl transition-all ${
                    active
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                      : 'border-border bg-card hover:bg-muted/30'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-foreground">
                    <Icon size={16} className={active ? 'text-primary' : 'text-muted-foreground'} />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-xs font-normal text-muted-foreground mt-1">{item.desc}</p>
                </Button>
              );
            })}
          </div>

          {/* Primary Manager & Department Heads Configuration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-border">
            <div>
              <Label className="block text-xs font-bold text-foreground mb-1.5">
                {mode === 'single_manager'
                  ? tr('Manajer Utama Perusahaan', 'Primary Company Manager')
                  : tr('Manajer Utama / Fallback Direksi (Opsional)', 'Primary / Fallback Manager (Optional)')}
              </Label>
              <Select
                value={primaryManagerId || '__none__'}
                onValueChange={(v) => setPrimaryManagerId(v === '__none__' ? '' : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{tr('-- Tidak Ada --', '-- None --')}</SelectItem>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.full_name} ({e.job_title}{e.level_code ? ` · ${e.level_code}` : ''})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {mode === 'department_head' && (
              <div className="space-y-2">
                <Label className="block text-xs font-bold text-foreground">
                  {tr('Kepala Departemen', 'Department Heads')}
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {departments.map((d) => (
                    <div key={d.id} className="p-2.5 rounded-xl border border-border bg-muted/30">
                      <div className="text-[11px] font-bold text-foreground mb-1">{d.name}</div>
                      <Select
                        value={deptManagers[d.id] || '__none__'}
                        onValueChange={(v) => setDeptManagers({ ...deptManagers, [d.id]: v === '__none__' ? '' : v })}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">{tr('-- Pilih Kepala Dept --', '-- Select Head --')}</SelectItem>
                          {employees.map((e) => (
                            <SelectItem key={e.id} value={e.id}>
                              {e.full_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Visual Org Chart Canvas */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Network size={18} className="text-primary" />
              <h3 className="text-sm font-bold text-foreground">
                {tr('Bagan Organisasi (Org Chart)', 'Visual Org Chart')}
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Users size={13} /> {employees.length} {tr('karyawan aktif', 'active staff')}
            </span>
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm text-muted-foreground">{tr('Memuat bagan...', 'Loading chart...')}</div>
          ) : tree.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
              {tr('Belum ada data karyawan aktif.', 'No active employees found.')}
            </div>
          ) : (
            <div className="overflow-x-auto pb-6 pt-2">
              <div className="inline-flex min-w-full justify-center gap-10 px-4">
                {tree.map((root) => (
                  <TreeNodeCard key={root.id} node={root} />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
