import React, { useState } from 'react';
import {
  Search,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Calendar,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OnboardingHire, RefOption, getInitials } from './types';
import { OnboardingInvitesSection } from './OnboardingInvitesSection';

interface OnboardingTabProps {
  hires: OnboardingHire[];
  onToggleTask: (taskId: string) => void;
  departments: RefOption[];
  branches: RefOption[];
  onConverted: () => void;
}

export const OnboardingTab: React.FC<OnboardingTabProps> = ({ hires, onToggleTask, departments, branches, onConverted }) => {
  const { tr } = useLanguage();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});

  const isHireDone = (h: OnboardingHire) =>
    h.tasks.length > 0 && h.tasks.every((t) => Boolean(t.is_completed));

  const inProgressCount = hires.filter((h) => !isHireDone(h)).length;
  const completedCount = hires.filter((h) => isHireDone(h)).length;

  const q = search.trim().toLowerCase();
  const filteredHires = hires.filter((h) => {
    const done = isHireDone(h);
    if (filter === 'in_progress' && done) return false;
    if (filter === 'completed' && !done) return false;
    if (q && !`${h.employee_name} ${h.nik} ${h.job_title}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const isExpanded = (h: OnboardingHire) => {
    if (h.employee_id in collapsedMap) return !collapsedMap[h.employee_id];
    // Expand in-progress hires by default, collapse completed ones to keep view clean
    return !isHireDone(h);
  };

  const toggleExpand = (h: OnboardingHire) => {
    const currentlyExpanded = isExpanded(h);
    setCollapsedMap((prev) => ({ ...prev, [h.employee_id]: currentlyExpanded }));
  };

  const roleBadgeClass = (role: string) => {
    const r = String(role || '').toUpperCase();
    if (r === 'IT') return 'bg-sky-500/10 text-sky-600 border-sky-500/20';
    if (r === 'MANAGER') return 'bg-amber-500/10 text-amber-600 border-amber-500/20';
    return 'bg-muted text-muted-foreground border-border';
  };

  return (
    <div className="space-y-4">
      <OnboardingInvitesSection departments={departments} branches={branches} onConverted={onConverted} />

      {/* Slim Filter Row */}
      {hires.length > 0 && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Cari nama karyawan, NIK, posisi...', 'Search employee name, NIK, role...')}
              className="h-9 pl-9 text-xs"
            />
          </div>

          <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
            <TabsList className="h-9">
              <TabsTrigger value="all" className="text-xs px-2.5">
                {tr('Semua', 'All')} ({hires.length})
              </TabsTrigger>
              <TabsTrigger value="in_progress" className="text-xs px-2.5">
                {tr('Berjalan', 'In Progress')} ({inProgressCount})
              </TabsTrigger>
              <TabsTrigger value="completed" className="text-xs px-2.5">
                {tr('Selesai', 'Completed')} ({completedCount})
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      )}

      {hires.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center space-y-2">
            <ClipboardCheck size={24} className="mx-auto text-muted-foreground/40" />
            <p className="text-sm font-semibold text-foreground">
              {tr('Belum ada onboarding aktif', 'No new hires in onboarding yet')}
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {tr(
                'Saat kandidat direkrut dari Pipeline atau dibuat dari formulir data di atas, checklist onboarding HR, IT, dan Manager akan muncul di sini.',
                'When a candidate is hired from the Pipeline, or a new hire is created from a details form above, their HR, IT, and Manager onboarding checklist appears here.'
              )}
            </p>
          </CardContent>
        </Card>
      ) : filteredHires.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-xs text-muted-foreground">
            {tr('Tidak ada karyawan baru yang cocok dengan filter.', 'No onboarding records match your filter.')}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredHires.map((h) => {
            const doneCount = h.tasks.filter((t) => Boolean(t.is_completed)).length;
            const total = h.tasks.length;
            const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
            const allDone = total > 0 && doneCount === total;
            const expanded = isExpanded(h);

            return (
              <Card key={h.employee_id}>
                <CardContent className="p-0">
                  {/* Header Row */}
                  <button
                    type="button"
                    onClick={() => toggleExpand(h)}
                    className="flex w-full flex-col gap-3 px-5 py-4 text-left sm:flex-row sm:items-center sm:justify-between hover:bg-muted/20 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-muted-foreground shrink-0">
                        {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      </span>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs font-bold text-foreground">
                        {getInitials(h.employee_name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">{h.employee_name}</span>
                          <Badge variant="secondary" className="font-mono text-[10px]">
                            {h.nik}
                          </Badge>
                          {allDone && (
                            <Badge variant="success" className="text-[10px]">
                              {tr('Selesai', 'Completed')}
                            </Badge>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-muted-foreground">
                          <span>{h.job_title}</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={11} />
                            {tr('Bergabung:', 'Joined:')} {h.join_date}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pl-7 sm:pl-0 shrink-0">
                      <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full transition-all ${allDone ? 'bg-emerald-500' : 'bg-primary'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-16 text-right font-mono text-xs font-semibold tabular-nums text-foreground">
                        {doneCount}/{total} <span className="text-muted-foreground font-normal">({pct}%)</span>
                      </span>
                    </div>
                  </button>

                  {/* Checklist Items */}
                  {expanded && (
                    <div className="border-t border-border px-5 py-3.5 bg-muted/10">
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        {h.tasks.map((t) => {
                          const completed = Boolean(t.is_completed);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onToggleTask(t.id)}
                              className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                                completed
                                  ? 'border-emerald-500/25 bg-emerald-500/5 text-muted-foreground hover:bg-emerald-500/10'
                                  : 'border-border bg-card text-foreground hover:border-foreground/25'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {completed ? (
                                  <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                                ) : (
                                  <Circle size={16} className="shrink-0 text-muted-foreground/60" />
                                )}
                                <span className={`truncate ${completed ? 'line-through text-muted-foreground' : 'font-medium'}`}>
                                  {t.title}
                                </span>
                              </div>
                              <span
                                className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${roleBadgeClass(
                                  t.owner_role
                                )}`}
                              >
                                {t.owner_role}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
