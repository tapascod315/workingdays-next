import { NextRequest, NextResponse } from 'next/server';
import { getHolidays } from '@/lib/holidays';
import { computeBusinessDate, BadRequestError } from '@/lib/businessTime';

// Fuerza runtime Node.js (no Edge) para usar Luxon sin fricción
export const runtime = 'nodejs';

type Success = { date: string };
type ApiError = { error: 'InvalidParameters' | 'ServiceUnavailable'; message: string };

export async function GET(req: NextRequest): Promise<NextResponse<Success | ApiError>> {
  try {
    const { searchParams } = new URL(req.url);
    const daysStr = searchParams.get('days');
    const hoursStr = searchParams.get('hours');
    const date = searchParams.get('date');

    if (!daysStr && !hoursStr) {
      return NextResponse.json({ error: 'InvalidParameters', message: 'Provide days and/or hours' }, { status: 400 });
    }

    const days = daysStr ? Number(daysStr) : 0;
    const hours = hoursStr ? Number(hoursStr) : 0;
    if ((daysStr && (!Number.isInteger(days) || days < 1)) || (hoursStr && (!Number.isInteger(hours) || hours < 1))) {
      return NextResponse.json({ error: 'InvalidParameters', message: 'days/hours must be positive integers' }, { status: 400 });
    }
    if (date && !/Z$/i.test(date)) {
      return NextResponse.json({ error: 'InvalidParameters', message: 'date must be UTC ISO8601 ending with Z' }, { status: 400 });
    }

    const holidays = await getHolidays().catch(() => null);
    if (!holidays) {
      return NextResponse.json({ error: 'ServiceUnavailable', message: 'Holidays source unavailable' }, { status: 503 });
    }

    const isoUtc = computeBusinessDate({
      startUtcIso: date ?? null,
      days,
      hours,
      holidays,
    });

    return NextResponse.json({ date: isoUtc }, { status: 200 });
  } catch (e: unknown) {
    if (e instanceof BadRequestError) {
      return NextResponse.json({ error: 'InvalidParameters', message: e.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'ServiceUnavailable', message: 'Unexpected error' }, { status: 503 });
  }
}
