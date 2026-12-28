import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api';
import { getCalendarRuntimeData } from '@/services/calendar';

export const dynamic = 'force-dynamic';

/** 日历挂件运行时数据（自动更新的法定节假日 + 当前归属地寒暑假/春秋假） */
export const GET = withAuth(async () => {
  return NextResponse.json(await getCalendarRuntimeData());
});
