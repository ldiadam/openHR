import React, { useState } from 'react';
import {
  Search,
  Plus,
  Users,
  RefreshCw,
  Pencil,
  Trash2,
  MoreHorizontal,
  ArrowRight,
  MapPin,
  Briefcase,
  Calendar,
  Copy,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Candidate, JobOpening, formatCompactIdr } from './types';

interface JobOpeningsTabProps {
  jobs: JobOpening[];
  candidates: Candidate[];
  rescoringJobId: string | null;
  onNewJob: () => void;
  onEditJob: (job: JobOpening) => void;
  onDeleteJob: (job: JobOpening) => void;
  onChangeJobStatus: (job: JobOpening, status: string) => void;
  onRescoreJob: (jobId: string) => void;
  onViewCandidates: (jobId: string) => void;
}

const WORK_MODE_LABEL: Record<string, string> = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote: 'Remote',
};

export const JobOpeningsTab: React.FC<JobOpeningsTabProps> = ({
  jobs,
  candidates,
  rescoringJobId,
  onNewJob,
  onEditJob,
  onDeleteJob,
  onChangeJobStatus,
  onRescoreJob,
  onViewCandidates,
}) => {
  const { tr } = useLanguage();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'paused' | 'closed'>('all');

  const q = search.trim().toLowerCase();
  const filteredJobs = jobs.filter((j) => {
    if (statusFilter !== 'all' && j.status !== statusFilter) return false;
    if (
      q &&
      !`${j.title} ${j.department_name || ''} ${j.branch_name || ''} ${j.employment_type || ''}`
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    return true;
  });

  const openCount = jobs.filter((j) => j.status === 'open').length;
  const pausedCount = jobs.filter((j) => j.status === 'paused').length;
  const closedCount = jobs.filter((j) => j.status === 'closed').length;

  const statusDot = (status: string) => {
    if (status === 'open') return 'bg-emerald-500';
    if (status === 'paused') return 'bg-amber-500';
    return 'bg-zinc-400';
  };

  return (
    <div className="space-y-4">
      {/* Slim Filter Row */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr('Cari posisi, departemen, cabang...', 'Search title, department, branch...')}
            className="h-9 pl-9 text-xs"
          />
        </div>

        <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
          <TabsList className="h-9">
            <TabsTrigger value="all" className="text-xs px-2.5">
              {tr('Semua', 'All')} ({jobs.length})
            </TabsTrigger>
            <TabsTrigger value="open" className="text-xs px-2.5">
              Open ({openCount})
            </TabsTrigger>
            <TabsTrigger value="paused" className="text-xs px-2.5">
              Paused ({pausedCount})
            </TabsTrigger>
            <TabsTrigger value="closed" className="text-xs px-2.5">
              Closed ({closedCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Jobs Table */}
      {jobs.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center space-y-3">
            <p className="text-sm font-semibold text-foreground">
              {tr('Belum ada lowongan kerja', 'No job openings yet')}
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {tr(
                'Buat lowongan pertama Anda. Lowongan berstatus Open akan tampil otomatis di halaman karir publik.',
                'Create your first position. Open roles automatically appear on your public careers portal.'
              )}
            </p>
            <Button type="button" size="sm" onClick={onNewJob}>
              <Plus size={14} />
              <span>{tr('Buat Lowongan', 'New Job Opening')}</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4">{tr('Posisi', 'Position')}</TableHead>
                  <TableHead className="px-4">{tr('Kandidat & Kuota', 'Candidates & Headcount')}</TableHead>
                  <TableHead className="px-4">{tr('Detail', 'Details')}</TableHead>
                  <TableHead className="px-4">{tr('Status', 'Status')}</TableHead>
                  <TableHead className="px-4 text-right">{tr('Aksi', 'Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredJobs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-xs text-muted-foreground">
                      {tr('Tidak ada lowongan yang sesuai filter.', 'No job openings match your filter.')}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredJobs.map((j) => {
                    const jobCands = candidates.filter((c) => c.job_id === j.id);
                    const totalCands = Number(j.candidate_count ?? jobCands.length);
                    const interviewCount = jobCands.filter((c) => c.stage === 'interview' || c.stage === 'offer').length;
                    const hiredCount = jobCands.filter((c) => c.stage === 'hired').length;
                    const headcount = Number(j.headcount || 1);

                    return (
                      <TableRow key={j.id} className="hover:bg-muted/30">
                        <TableCell className="px-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onEditJob(j)}
                                className="text-left text-xs font-semibold text-foreground hover:underline cursor-pointer"
                              >
                                {j.title}
                              </button>
                              {j.employment_type && (
                                <Badge variant="secondary" className="text-[10px] font-medium">
                                  {j.employment_type}
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Briefcase size={11} />
                                {j.department_name || tr('Umum', 'General')}
                              </span>
                              {j.branch_name && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin size={11} />
                                  {j.branch_name}
                                </span>
                              )}
                              {j.work_mode && <span>{WORK_MODE_LABEL[j.work_mode] || j.work_mode}</span>}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="px-4">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                              <Users size={12} className="text-muted-foreground" />
                              <span className="font-mono font-semibold">{totalCands}</span>
                              <span className="text-muted-foreground">{tr('kandidat', 'candidates')}</span>
                              {interviewCount > 0 && (
                                <span className="text-[11px] text-amber-600 dark:text-amber-400">
                                  · {interviewCount} {tr('aktif', 'in progress')}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground font-mono">
                              {hiredCount}/{headcount} {tr('terisi', 'filled')}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="px-4 text-[11px] text-muted-foreground">
                          <div className="space-y-0.5">
                            {(Number(j.salary_min || 0) > 0 || Number(j.salary_max || 0) > 0) && (
                              <div className="font-mono text-foreground/85">
                                {j.salary_min ? formatCompactIdr(j.salary_min) : '-'}
                                {j.salary_max ? ` – ${formatCompactIdr(j.salary_max)}` : ''}
                              </div>
                            )}
                            {j.closing_date ? (
                              <div className="inline-flex items-center gap-1">
                                <Calendar size={11} />
                                <span>
                                  {tr('Tutup:', 'Closes:')} {j.closing_date}
                                </span>
                              </div>
                            ) : (
                              !j.salary_min && !j.salary_max && <span>-</span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="px-4">
                          <Select value={j.status} onValueChange={(v) => onChangeJobStatus(j, v)}>
                            <SelectTrigger className="h-8 w-[112px] text-xs font-medium">
                              <div className="flex items-center gap-1.5">
                                <span className={`h-1.5 w-1.5 rounded-full ${statusDot(j.status)}`} />
                                <SelectValue />
                              </div>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="open" className="text-xs">Open</SelectItem>
                              <SelectItem value="paused" className="text-xs">Paused</SelectItem>
                              <SelectItem value="closed" className="text-xs">Closed</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>

                        <TableCell className="px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-[11px]"
                              onClick={() => onViewCandidates(j.id)}
                            >
                              <span>{tr('Pipeline', 'Pipeline')}</span>
                              <ArrowRight size={11} />
                            </Button>

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="ghost" size="icon" className="h-7 w-7">
                                  <MoreHorizontal size={14} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem onClick={() => onEditJob(j)}>
                                  <Pencil size={13} />
                                  <span>{tr('Ubah Lowongan', 'Edit Job')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={rescoringJobId === j.id}
                                  onClick={() => onRescoreJob(j.id)}
                                >
                                  <RefreshCw size={13} className={rescoringJobId === j.id ? 'animate-spin' : ''} />
                                  <span>{tr('Nilai Ulang ATS CV', 'Re-score All CVs')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => {
                                    navigator.clipboard?.writeText(`${window.location.origin}/careers?job=${j.id}`);
                                    toast.success(tr('Tautan lowongan disalin.', 'Job link copied.'));
                                  }}
                                >
                                  <Copy size={13} />
                                  <span>{tr('Salin Tautan Lowongan', 'Copy Job Link')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => onDeleteJob(j)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 size={13} />
                                  <span>{tr('Hapus Lowongan', 'Delete Job')}</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
