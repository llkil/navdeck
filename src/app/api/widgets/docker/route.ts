import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withAuth } from '@/lib/api';
import {
  controlDockerContainer,
  getDockerEngineInfo,
  getDockerResourceStats,
  getDockerStatus,
  isDockerAvailable,
} from '@/lib/docker';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

const dockerActionSchema = z.object({
  containerId: z.string().trim().min(1).max(128),
  action: z.enum(['start', 'stop', 'restart']),
});

/**
 * Docker widget 数据 API
 * - GET: 返回容器状态 + 资源水位聚合
 * - POST: 控制单个容器（start / stop / restart）
 */
/** 从请求头取访问 NavDeck 的主机名（去掉端口与 IPv6 方括号），用于拼接容器 Web 入口 */
function requestHostname(req: Request): string | undefined {
  const forwarded = req.headers.get('x-forwarded-host');
  const raw = (forwarded ?? req.headers.get('host') ?? '').split(',')[0].trim();
  if (!raw) return undefined;
  const host = raw.replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
  return host || undefined;
}

export const GET = withAuth(async (_session, req) => {
  const host = requestHostname(req);
  const available = await isDockerAvailable();
  if (!available) {
    return NextResponse.json(
      {
        available: false,
        status: {
          running: 0,
          total: 0,
          stopped: 0,
          runningNames: [],
          containers: [],
        },
        resource: {
          cpuPercent: 0,
          memoryPercent: 0,
          diskReadBytesPerSec: 0,
          diskWriteBytesPerSec: 0,
        },
        engine: { images: 0, serverVersion: '', cpus: 0, memTotalBytes: 0 },
      },
      { headers: NO_STORE_HEADERS },
    );
  }

  const [status, resource, engine] = await Promise.all([
    getDockerStatus(host),
    getDockerResourceStats(),
    getDockerEngineInfo(),
  ]);

  return NextResponse.json(
    { available: true, status, resource, engine },
    { headers: NO_STORE_HEADERS },
  );
});

export const POST = withAuth(async (_session, req) => {
  try {
    const body = await req.json();
    const parsed = dockerActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: '参数不合法' }, { status: 400 });
    }
    const { containerId, action } = parsed.data;
    const result = await controlDockerContainer(containerId, action);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '容器操作失败';
    return NextResponse.json({ error: message }, { status: 400 });
  }
});