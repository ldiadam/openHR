export interface CalendarHoliday {
  id?: string;
  date: string;
  name: string;
  type?: string;
}

export interface WorkingDaysBreakdown {
  workingDays: number;
  totalCalendarDays: number;
  weekendDays: number;
  holidayDays: number;
  matchedHolidays: CalendarHoliday[];
}

/**
 * Counts working days (Mon–Fri, excluding company/public holidays from the calendar)
 * in an inclusive YYYY-MM-DD date range.
 */
export function calculateWorkingDays(
  startISO: string,
  endISO: string,
  holidays: CalendarHoliday[] = []
): WorkingDaysBreakdown {
  if (!startISO || !endISO) {
    return {
      workingDays: 0,
      totalCalendarDays: 0,
      weekendDays: 0,
      holidayDays: 0,
      matchedHolidays: [],
    };
  }

  const start = new Date(`${startISO.slice(0, 10)}T00:00:00Z`);
  const end = new Date(`${endISO.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return {
      workingDays: 0,
      totalCalendarDays: 0,
      weekendDays: 0,
      holidayDays: 0,
      matchedHolidays: [],
    };
  }

  const holidayByDate = new Map<string, CalendarHoliday>();
  for (const h of holidays) {
    const key = String(h.date || '').slice(0, 10);
    if (key && !holidayByDate.has(key)) {
      holidayByDate.set(key, h);
    }
  }

  let workingDays = 0;
  let totalCalendarDays = 0;
  let weekendDays = 0;
  let holidayDays = 0;
  const matchedHolidays: CalendarHoliday[] = [];

  for (const cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    totalCalendarDays++;
    const dayOfWeek = cursor.getUTCDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendDays++;
      continue;
    }
    const iso = cursor.toISOString().slice(0, 10);
    const holiday = holidayByDate.get(iso);
    if (holiday) {
      holidayDays++;
      matchedHolidays.push(holiday);
      continue;
    }
    workingDays++;
  }

  return {
    workingDays,
    totalCalendarDays,
    weekendDays,
    holidayDays,
    matchedHolidays,
  };
}

/** Returns unique calendar years spanned by startISO..endISO (capped safely at 3 years). */
export function getYearsInRange(startISO: string, endISO: string): number[] {
  const y1 = Number(String(startISO || '').slice(0, 4));
  const y2 = Number(String(endISO || startISO || '').slice(0, 4));
  if (!Number.isFinite(y1) || y1 < 2000) return [];
  const endY = Number.isFinite(y2) && y2 >= y1 ? Math.min(y2, y1 + 2) : y1;
  const years: number[] = [];
  for (let y = y1; y <= endY; y++) years.push(y);
  return years;
}

/** Checks if a single YYYY-MM-DD date is a weekend or in the given holiday list. */
export function isWeekendOrHoliday(dateISO: string, holidays: CalendarHoliday[] = []): boolean {
  if (!dateISO) return false;
  const d = new Date(`${dateISO.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  const dow = d.getUTCDay();
  if (dow === 0 || dow === 6) return true;
  const key = dateISO.slice(0, 10);
  return holidays.some((h) => String(h.date || '').slice(0, 10) === key);
}

/** Computes hours between HH:MM start and end times (handles overnight wrap, rounded to 0.5h). */
export function calculateOvertimeHours(startHHMM: string, endHHMM: string): number {
  const [sh, sm] = String(startHHMM || '').split(':').map(Number);
  const [eh, em] = String(endHHMM || '').split(':').map(Number);
  if (!Number.isFinite(sh) || !Number.isFinite(sm) || !Number.isFinite(eh) || !Number.isFinite(em)) {
    return 0;
  }
  let diffMins = eh * 60 + em - (sh * 60 + sm);
  if (diffMins <= 0) diffMins += 24 * 60;
  return Math.max(0.5, Math.round((diffMins / 60) * 2) / 2);
}
