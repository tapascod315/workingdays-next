// src/lib/holidays.ts
export type HolidayIso = string; // 'YYYY-MM-DD'
export type HolidaysSet = Set<HolidayIso>;

let cache: { at: number; data: HolidaysSet } | null = null;
const TTL_MS = 12 * 60 * 60 * 1000;
const URL = 'https://content.capta.co/Recruitment/WorkingDays.json';

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null;
}

function extractIsoDate(value: unknown): string | null {
  // Acepta directamente un string ISO-YYYY-MM-DD* y recorta a YYYY-MM-DD
  if (typeof value === 'string') {
    const d = value.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
  }
  // Acepta objetos con claves { date | Date | iso | ISO }: string
  if (isRecord(value)) {
    const candidate = value.date ?? value.Date ?? value.iso ?? value.ISO;
    if (typeof candidate === 'string') {
      const d = candidate.slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
    }
  }
  return null;
}

function extractArrayFromObjectPayload(payload: Record<string, unknown>): unknown[] | null {
  const arr = (payload.dates ?? payload.holidays ?? payload.items) as unknown;
  return Array.isArray(arr) ? arr : null;
}

export async function getHolidays(): Promise<HolidaysSet> {
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) return cache.data;

  const resp = await fetch(URL, { next: { revalidate: 3600 } });
  if (!resp.ok) throw new Error('HolidaysUnavailable');

  const payload: unknown = await resp.json();
  const set = new Set<string>();

  if (Array.isArray(payload)) {
    for (const item of payload) {
      const d = extractIsoDate(item);
      if (d) set.add(d);
    }
  } else if (isRecord(payload)) {
    const arr = extractArrayFromObjectPayload(payload);
    if (arr) {
      for (const item of arr) {
        const d = extractIsoDate(item);
        if (d) set.add(d);
      }
    }
  }

  cache = { at: now, data: set };
  return set;
}
