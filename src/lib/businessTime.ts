import { DateTime, Duration } from 'luxon';
import type { HolidaysSet } from './holidays';

const TZ = 'America/Bogota';
const OPEN = { h: 8, m: 0 };
const LUNCH_START = { h: 12, m: 0 };
const LUNCH_END = { h: 13, m: 0 };
const CLOSE = { h: 17, m: 0 };

type Segment = 'MORNING' | 'LUNCH' | 'AFTERNOON' | 'OFF';

export interface ComputeInput {
  startUtcIso: string | null; // si null => ahora en CO
  days: number;               // >=0
  hours: number;              // >=0
  holidays: HolidaysSet;
}

export class BadRequestError extends Error {
  name = 'BadRequestError';
}

export function computeBusinessDate({ startUtcIso, days, hours, holidays }: ComputeInput): string {
  const baseLocal = startUtcIso
    ? fromUtcToLocalStrict(startUtcIso)
    : DateTime.now().setZone(TZ);

  const normalized = normalizeBaseline(baseLocal, holidays);
  const afterDays = days > 0 ? addBusinessDays(normalized, days, holidays) : normalized;
  const afterHours = hours > 0 ? addBusinessHours(afterDays, hours, holidays) : afterDays;
  return afterHours.setZone('UTC').toISO({ suppressMilliseconds: true })!;
}

function fromUtcToLocalStrict(iso: string): DateTime {
  if (!/Z$/i.test(iso)) throw new BadRequestError('date must be UTC ISO8601 ending with Z');
  const d = DateTime.fromISO(iso, { zone: 'UTC' }).setZone(TZ);
  if (!d.isValid) throw new BadRequestError('Invalid ISO date');
  return d;
}

function isHolidayLocal(d: DateTime, holidays: HolidaysSet): boolean {
  return holidays.has(d.toISODate()!);
}
function isBusinessDay(d: DateTime, holidays: HolidaysSet): boolean {
  const isWeekend = d.weekday === 6 || d.weekday === 7;
  return !isWeekend && !isHolidayLocal(d, holidays);
}

function segmentOf(d: DateTime): Segment {
  const mins = d.hour * 60 + d.minute;
  const to = (h: number, m: number) => h * 60 + m;
  if (mins >= to(OPEN.h, OPEN.m) && mins < to(LUNCH_START.h, LUNCH_START.m)) return 'MORNING';
  if (mins >= to(LUNCH_START.h, LUNCH_START.m) && mins < to(LUNCH_END.h, LUNCH_END.m)) return 'LUNCH';
  if (mins >= to(LUNCH_END.h, LUNCH_END.m) && mins < to(CLOSE.h, CLOSE.m)) return 'AFTERNOON';
  return 'OFF';
}

/** Normaliza “hacia atrás” al borde laboral más cercano. Si no es día hábil → día hábil anterior 17:00. */
function normalizeBaseline(d: DateTime, holidays: HolidaysSet): DateTime {
  let cur = d;
  if (!isBusinessDay(cur, holidays)) {
    do {
      cur = cur.minus({ days: 1 }).set({ hour: CLOSE.h, minute: CLOSE.m, second: 0, millisecond: 0 });
    } while (!isBusinessDay(cur, holidays));
    return cur;
  }
  const seg = segmentOf(cur);
  if (seg === 'OFF') {
    if (cur.hour >= CLOSE.h) return cur.set({ hour: CLOSE.h, minute: CLOSE.m, second: 0, millisecond: 0 });
    if (cur.hour < OPEN.h) return cur.set({ hour: OPEN.h, minute: OPEN.m, second: 0, millisecond: 0 });
  }
  if (seg === 'LUNCH') return cur.set({ hour: LUNCH_START.h, minute: LUNCH_START.m, second: 0, millisecond: 0 });
  return cur.set({ second: 0, millisecond: 0 });
}

function nextBusinessDaySameTime(d: DateTime, holidays: HolidaysSet): DateTime {
  let cur = d.plus({ days: 1 });
  while (!isBusinessDay(cur, holidays)) cur = cur.plus({ days: 1 });
  return cur;
}

function addBusinessDays(startLocal: DateTime, days: number, holidays: HolidaysSet): DateTime {
  let cur = startLocal;
  for (let i = 0; i < days; i++) cur = nextBusinessDaySameTime(cur, holidays);
  return cur;
}

function addBusinessHours(startLocal: DateTime, hours: number, holidays: HolidaysSet): DateTime {
  let cur = normalizeBaseline(startLocal, holidays);
  let remaining = Duration.fromObject({ hours }).as('minutes');

  while (remaining > 0.0001) {
    const seg = segmentOf(cur);
    if (seg === 'MORNING') {
      const untilLunch = DateTime.fromObject({ year: cur.year, month: cur.month, day: cur.day, hour: LUNCH_START.h, minute: LUNCH_START.m }, { zone: TZ });
      const capacity = untilLunch.diff(cur, 'minutes').minutes;
      if (remaining <= capacity) return cur.plus({ minutes: remaining });
      remaining -= capacity;
      cur = cur.set({ hour: LUNCH_END.h, minute: LUNCH_END.m });
      continue;
    }
    if (seg === 'AFTERNOON') {
      const untilClose = DateTime.fromObject({ year: cur.year, month: cur.month, day: cur.day, hour: CLOSE.h, minute: CLOSE.m }, { zone: TZ });
      const capacity = untilClose.diff(cur, 'minutes').minutes;
      if (remaining <= capacity) return cur.plus({ minutes: remaining });
      remaining -= capacity;
      const nextLocal = nextBusinessDaySameTime(cur, holidays).set({ hour: OPEN.h, minute: OPEN.m });
      cur = nextLocal;
      continue;
    }
    if (seg === 'LUNCH') { cur = cur.set({ hour: LUNCH_END.h, minute: LUNCH_END.m }); continue; }
    if (cur.hour >= CLOSE.h) { cur = nextBusinessDaySameTime(cur, holidays).set({ hour: OPEN.h, minute: OPEN.m }); continue; }
    if (cur.hour < OPEN.h) { cur = cur.set({ hour: OPEN.h, minute: OPEN.m }); continue; }
    if (!isBusinessDay(cur, holidays)) { // fallback defensivo
      do { cur = cur.minus({ days: 1 }).set({ hour: CLOSE.h, minute: CLOSE.m, second: 0, millisecond: 0 }); } while (!isBusinessDay(cur, holidays));
    }
  }
  return cur;
}
