import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api';
import { getSystemStats } from '@/lib/system-stats';

export const dynamic = 'force-dynamic';

/** 宿主机系统监控（CPU / 内存 / 磁盘 / 网络 / 运行时间） */
export const GET = withAuth(async () => {
  const stats = await getSystemStats();
  return NextResponse.json(stats, {
    headers: { 'Cache-Control': 'no-store' },
  });
});