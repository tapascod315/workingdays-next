export type HolidayIso = string; // 'YYYY-MM-DD'
export type HolidaysSet = Set<HolidayIso>;

let cache: { at: number; data: HolidaysSet } | null = null;
const TTL_MS = 12 * 60 * 60 * 1000;
const URL = 'https://content.capta.co/Recruitment/WorkingDays.json';

export async function getHolidays(): Promise<HolidaysSet> {
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) return cache.data;

  const resp = await fetch(URL, { next: { revalidate: 3600 } }); // 1h de revalidate en edge-cache de Next, + cache de proceso
  if (!resp.ok) throw new Error('HolidaysUnavailable');
  const payload = await resp.json();

  const set = new Set<string>();
  if (Array.isArray(payload)) {
    for (const item of payload) {
      if (typeof item === 'string') {
        const d = item.slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(d)) set.add(d);
      } else if (item && typeof item === 'object') {
        const v = (item as any).date ?? (item as any).Date ?? (item as any).iso ?? (item as any).ISO;
        if (typeof v === 'string') {
          const d = v.slice(0, 10);
          if (/^\d{4}-\d{2}-\d{2}$/.test(d)) set.add(d);
        }
      }
    }
  } else if (payload && typeof payload === 'object') {
    const arr: unknown = (payload as any).dates ?? (payload as any).holidays ?? (payload as any).items;
    if (Array.isArray(arr)) {
      for (const x of arr) {
        if (typeof x === 'string') {
          const d = x.slice(0, 10);
          if (/^\d{4}-\d{2}-\d{2}$/.test(d)) set.add(d);
        }
      }
    }
  }

  cache = { at: now, data: set };
  return set;
}
