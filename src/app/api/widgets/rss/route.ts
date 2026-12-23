import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import { getUserPreference, setUserPreference } from '@/lib/preferences';
import { fetchRssFeed } from '@/lib/rss';
import { rssWidgetConfigSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

interface RssConfig {
  url: string;
  title?: string;
  limit?: number;
}

function configKey(instanceId: string) {
  return `widgetConfig:rss:${instanceId}`;
}

/** GET /api/widgets/rss?instanceId=xxx：拉取并解析订阅 */
export const GET = withAuth(async (_session, req) => {
  const instanceId =
    new URL(req.url).searchParams.get('instanceId')?.trim() ?? '';
  if (!instanceId) {
    return NextResponse.json({ error: '缺少 instanceId' }, { status: 400 });
  }
  const instance = await prisma.widgetInstance.findUnique({
    where: { id: instanceId },
    select: { widgetKey: true },
  });
  if (instance?.widgetKey !== 'rss') {
    return NextResponse.json({ error: 'RSS 实例不存在' }, { status: 404 });
  }

  const config = await getUserPreference<RssConfig | null>(
    configKey(instanceId),
    null,
  );
  if (!config?.url) {
    return NextResponse.json({
      configured: false,
      config: { url: '', title: '', limit: 5 },
      feed: null,
      error: null,
    });
  }

  try {
    const feed = await fetchRssFeed(config.url, config.limit ?? 5);
    return NextResponse.json({
      configured: true,
      config,
      feed: {
        title: config.title?.trim() || feed.title,
        items: feed.items,
      },
      error: null,
    });
  } catch (error) {
    return NextResponse.json({
      configured: true,
      config,
      feed: null,
      error: error instanceof Error ? error.message : '订阅加载失败',
    });
  }
});

/** PUT /api/widgets/rss：保存订阅地址 */
export const PUT = withAuth(async (_session, req) => {
  const body = await req.json();
  const parsed = validateBody(rssWidgetConfigSchema, body);
  if (!parsed.ok) return parsed.response;
  const { instanceId, url, title, limit } = parsed.data;

  const instance = await prisma.widgetInstance.findUnique({
    where: { id: instanceId },
    select: { widgetKey: true },
  });
  if (instance?.widgetKey !== 'rss') {
    return NextResponse.json({ error: 'RSS 实例不存在' }, { status: 404 });
  }

  // 保存前试拉一次，避免保存一个永远失败的地址
  try {
    await fetchRssFeed(url, limit ?? 5);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '订阅验证失败' },
      { status: 400 },
    );
  }

  await setUserPreference(configKey(instanceId), {
    url,
    title: title || undefined,
    limit: limit ?? 5,
  });
  return NextResponse.json({ success: true });
});