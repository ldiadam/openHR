import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Video,
  MapPin,
  UserCheck,
  ExternalLink,
  Calendar as CalendarIcon,
  X,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Candidate, formatShortDateTime } from './types';

interface InterviewCalendarTabProps {
  candidates: Candidate[];
  onSelectCandidate: (cand: Candidate) => void;
  onReschedule: (cand: Candidate) => void;
}

export const InterviewCalendarTab: React.FC<InterviewCalendarTabProps> = ({
  candidates,
  onSelectCandidate,
  onReschedule,
}) => {
  const { tr, lang } = useLanguage();
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);

  const [yStr, mStr] = calendarMonth.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const firstDay = new Date(year, monthIdx, 1).getDay();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString().slice(0, 16);

  const scheduled = candidates
    .filter((c) => Boolean(c.interview_at))
    .sort((a, b) => String(a.interview_at).localeCompare(String(b.interview_at)));

  const shiftMonth = (delta: number) => {
    const d = new Date(year, monthIdx + delta, 1);
    setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    setSelectedDate(null);
  };

  const monthLabel = new Date(year, monthIdx, 1).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  const weekdays =
    lang === 'id'
      ? ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const dayFiltered = selectedDate
    ? scheduled.filter((c) => String(c.interview_at).startsWith(selectedDate))
    : scheduled;

  const upcoming = dayFiltered.filter((c) => String(c.interview_at) >= nowIso);
  const past = dayFiltered.filter((c) => String(c.interview_at) < nowIso).reverse();

  const renderAgendaCard = (c: Candidate) => {
    const isUrl = Boolean(c.interview_location && /^https?:\/\//i.test(c.interview_location));
    return (
      <div
        key={c.id}
        onClick={() => onSelectCandidate(c)}
        className="rounded-lg border border-border bg-card p-3 space-y-2 text-xs cursor-pointer hover:border-foreground/25 transition-colors"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-semibold text-foreground">{c.full_name}</div>
            <div className="truncate text-[11px] text-muted-foreground">{c.job_title}</div>
          </div>
          <Badge variant={c.interview_type === 'onsite' ? 'secondary' : 'info'} className="text-[10px] shrink-0">
            {c.interview_type === 'onsite' ? 'On-site' : 'Online'}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-foreground">
          <Clock size={12} className="text-amber-500 shrink-0" />
          <span>{formatShortDateTime(c.interview_at)}</span>
        </div>

        {c.interview_location && (
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            {c.interview_type === 'onsite' ? (
              <MapPin size={11} className="shrink-0" />
            ) : (
              <Video size={11} className="shrink-0" />
            )}
            <span className="truncate">{c.interview_location}</span>
          </div>
        )}

        {c.interviewer_name && (
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <UserCheck size={11} className="shrink-0" />
            <span className="truncate">{c.interviewer_name}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1 border-t border-border/60" onClick={(e) => e.stopPropagation()}>
          {isUrl && (
            <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-[11px]" asChild>
              <a href={c.interview_location!} target="_blank" rel="noreferrer">
                <ExternalLink size={11} />
                <span>{tr('Buka Link', 'Join')}</span>
              </a>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 px-2 text-[11px]"
            onClick={() => onReschedule(c)}
          >
            {tr('Ubah Jadwal', 'Reschedule')}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Monthly Calendar */}
      <Card className="lg:col-span-8">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-sm font-semibold capitalize">{monthLabel}</CardTitle>
          <div className="flex items-center gap-1">
            <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => shiftMonth(-1)}>
              <ChevronLeft size={14} />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                setCalendarMonth(todayStr.slice(0, 7));
                setSelectedDate(null);
              }}
            >
              {tr('Hari Ini', 'Today')}
            </Button>
            <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => shiftMonth(1)}>
              <ChevronRight size={14} />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-1.5">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
            {weekdays.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (!day) {
                return <div key={`empty-${idx}`} className="min-h-[82px] rounded-lg bg-muted/20" />;
              }
              const dateStr = `${calendarMonth}-${String(day).padStart(2, '0')}`;
              const dayItems = scheduled.filter((c) => String(c.interview_at).startsWith(dateStr));
              const isToday = dateStr === todayStr;
              const isSelected = selectedDate === dateStr;

              return (
                <div
                  key={dateStr}
                  onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                  className={`min-h-[82px] rounded-lg border p-1.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                      : isToday
                        ? 'border-foreground/30 bg-muted/30'
                        : 'border-border bg-card hover:bg-muted/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums ${
                        isToday ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                      }`}
                    >
                      {day}
                    </span>
                    {dayItems.length > 0 && (
                      <span className="text-[10px] font-mono text-muted-foreground">{dayItems.length}</span>
                    )}
                  </div>

                  <div className="mt-1 space-y-1">
                    {dayItems.slice(0, 2).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCandidate(c);
                        }}
                        className="w-full truncate rounded bg-amber-500/15 px-1.5 py-0.5 text-left text-[10px] font-medium text-amber-600 hover:bg-amber-500/25 transition-colors cursor-pointer"
                        title={`${String(c.interview_at).slice(11, 16)} · ${c.full_name} (${c.job_title})`}
                      >
                        <span className="font-mono">{String(c.interview_at).slice(11, 16)}</span> {c.full_name}
                      </button>
                    ))}
                    {dayItems.length > 2 && (
                      <div className="px-1 text-[10px] font-medium text-muted-foreground">
                        +{dayItems.length - 2} {tr('lainnya', 'more')}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Agenda Sidebar */}
      <Card className="lg:col-span-4 flex flex-col">
        <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {selectedDate ? `${tr('Jadwal', 'Agenda')} · ${selectedDate}` : tr('Agenda Mendatang', 'Upcoming Agenda')}
          </CardTitle>
          {selectedDate && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-1.5 text-[11px]"
              onClick={() => setSelectedDate(null)}
            >
              <X size={12} />
              <span>{tr('Semua', 'All')}</span>
            </Button>
          )}
        </CardHeader>

        <CardContent className="flex-1 space-y-3 overflow-y-auto max-h-[540px]">
          {dayFiltered.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CalendarIcon size={22} className="mx-auto text-muted-foreground/40" />
              <p className="text-xs text-muted-foreground">
                {selectedDate
                  ? tr('Tidak ada interview di tanggal ini.', 'No interviews scheduled on this date.')
                  : tr('Pindahkan kandidat ke tahap Interview untuk menjadwalkan.', 'Move any candidate to Interview to schedule.')}
              </p>
            </div>
          ) : (
            <>
              {upcoming.length > 0 ? (
                <div className="space-y-2.5">{upcoming.map(renderAgendaCard)}</div>
              ) : (
                !selectedDate && (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    {tr('Tidak ada jadwal interview mendatang.', 'No upcoming interviews.')}
                  </p>
                )
              )}

              {past.length > 0 && (
                <div className="pt-2 border-t border-border space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowPast((v) => !v)}
                    className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <span>
                      {tr('Selesai / Berlalu', 'Past')} ({past.length})
                    </span>
                    <span className="text-[10px] font-normal normal-case">
                      {showPast ? tr('Sembunyikan', 'Hide') : tr('Tampilkan', 'Show')}
                    </span>
                  </button>
                  {(showPast || Boolean(selectedDate)) && (
                    <div className="space-y-2 opacity-80">{past.map(renderAgendaCard)}</div>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
