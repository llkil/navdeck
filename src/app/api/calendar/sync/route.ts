import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { calendarSyncSchema } from '@/lib/validation';
import { syncCalendarNow } from '@/services/calendar';

export const dynamic = 'force-dynamic';

/** 手动触发日历数据更新；body: { target?: 'all' | 'holiday' | 'vacation' } */
export const POST = withAuth(async (_session, req) => {
  const parsed = validateBody(
    calendarSyncSchema,
    await req.json().catch(() => ({})),
  );
  if (!parsed.ok) return parsed.response;
  const result = await syncCalendarNow({
    target: parsed.data.target ?? 'all',
    manual: true,
  });
  return NextResponse.json(result);
});
