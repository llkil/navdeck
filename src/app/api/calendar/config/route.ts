import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { calendarSettingsUpdateSchema } from '@/lib/validation';
import {
  getCalendarRuntimeData,
  getCalendarSettings,
  updateCalendarSettings,
} from '@/services/calendar';

export const dynamic = 'force-dynamic';

export const GET = withAuth(async () => {
  const [settings, data] = await Promise.all([
    getCalendarSettings(),
    getCalendarRuntimeData(),
  ]);
  return NextResponse.json({ settings, status: data.status });
});

export const PATCH = withAuth(async (_session, req) => {
  const parsed = validateBody(
    calendarSettingsUpdateSchema,
    await req.json().catch(() => null),
  );
  if (!parsed.ok) return parsed.response;
  const settings = await updateCalendarSettings(parsed.data);
  const data = await getCalendarRuntimeData();
  return NextResponse.json({ settings, status: data.status });
});
