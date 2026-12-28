import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { calendarLocationReportSchema } from '@/lib/validation';
import { recordDetectedLocation } from '@/services/calendar';

export const dynamic = 'force-dynamic';

/** 浏览器识别出当前访问者 IP 归属地后上报，供自动模式搜索假期使用 */
export const POST = withAuth(async (_session, req) => {
  const parsed = validateBody(
    calendarLocationReportSchema,
    await req.json().catch(() => null),
  );
  if (!parsed.ok) return parsed.response;
  return NextResponse.json(await recordDetectedLocation(parsed.data.city));
});
