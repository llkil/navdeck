import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import type { MediaLibraryConfig } from '@/lib/media-library';
import { getUserPreference } from '@/lib/preferences';

export const dynamic = 'force-dynamic';

const ITEM_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * GET /api/widgets/media-library/poster?instanceId=xxx&itemId=yyy
 * 代理媒体服务器封面图（/Items/{id}/Images/Primary）：令牌留在服务端，
 * 浏览器无法直连媒体服务器时也能显示海报。
 */
export const GET = withAuth(async (_session, req) => {
  const params = new URL(req.url).searchParams;
  const instanceId = params.get('instanceId')?.trim() ?? '';
  const itemId = params.get('itemId')?.trim() ?? '';
  if (!instanceId || !ITEM_ID_PATTERN.test(itemId)) {
    return NextResponse.json({ error: '缺少参数' }, { status: 400 });
  }
  const instance = await prisma.widgetInstance.findUnique({
    where: { id: instanceId },
    select: { widgetKey: true },
  });
  if (instance?.widgetKey !== 'media-library') {
    return NextResponse.json({ error: '媒体库实例不存在' }, { status: 404 });
  }
  const config = await getUserPreference<MediaLibraryConfig | null>(
    `widgetConfig:media-library:${instanceId}`,
    null,
  );
  if (!config?.url || !config.apiKey) {
    return NextResponse.json({ error: '媒体库未配置' }, { status: 404 });
  }
  const base = config.url.trim().replace(/\/+$/, '');
  const url = `${base}/Items/${encodeURIComponent(itemId)}/Images/Primary?maxHeight=360&quality=80&api_key=${encodeURIComponent(config.apiKey)}`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
      headers: { Accept: 'image/*', 'X-Emby-Token': config.apiKey },
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!res.ok || !contentType.startsWith('image/')) {
      return NextResponse.json({ error: '封面不可用' }, { status: 404 });
    }
    const buffer = await res.arrayBuffer();
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch {
    return NextResponse.json({ error: '封面加载失败' }, { status: 404 });
  }
});
