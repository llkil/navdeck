import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import {
  fetchMediaLibrary,
  normalizeMediaServerProvider,
  type MediaLibraryConfig,
} from '@/lib/media-library';
import { getUserPreference, setUserPreference } from '@/lib/preferences';
import { mediaLibraryWidgetConfigSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

function configKey(instanceId: string) {
  return `widgetConfig:media-library:${instanceId}`;
}

/** GET /api/widgets/media-library?instanceId=xxx：读取配置并统计媒体库数量 */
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
  if (instance?.widgetKey !== 'media-library') {
    return NextResponse.json({ error: '媒体库实例不存在' }, { status: 404 });
  }

  const config = await getUserPreference<MediaLibraryConfig | null>(
    configKey(instanceId),
    null,
  );
  if (!config?.url || !config.apiKey) {
    return NextResponse.json({
      configured: false,
      config: { url: '', provider: 'jellyfin', name: '', hasApiKey: false },
      media: null,
      error: null,
    });
  }

  const baseConfig = {
    url: config.url,
    provider: normalizeMediaServerProvider(config.provider),
    name: (config.name ?? '').trim(),
    hasApiKey: true,
  };
  try {
    const media = await fetchMediaLibrary(config);
    return NextResponse.json({
      configured: true,
      config: baseConfig,
      media,
      error: null,
    });
  } catch (error) {
    return NextResponse.json({
      configured: true,
      config: baseConfig,
      media: null,
      error: error instanceof Error ? error.message : '媒体库加载失败',
    });
  }
});

/** PUT /api/widgets/media-library：保存媒体服务器地址、API Key、类型与自定义名称 */
export const PUT = withAuth(async (_session, req) => {
  const body = await req.json();
  const parsed = validateBody(mediaLibraryWidgetConfigSchema, body);
  if (!parsed.ok) return parsed.response;
  const { instanceId, url, apiKey, provider, name } = parsed.data;

  const instance = await prisma.widgetInstance.findUnique({
    where: { id: instanceId },
    select: { widgetKey: true },
  });
  if (instance?.widgetKey !== 'media-library') {
    return NextResponse.json({ error: '媒体库实例不存在' }, { status: 404 });
  }

  const existing = await getUserPreference<MediaLibraryConfig | null>(
    configKey(instanceId),
    null,
  );
  const effectiveKey = (apiKey ?? '').trim() || existing?.apiKey || '';
  if (!effectiveKey) {
    return NextResponse.json(
      { error: '请填写 API Key', fieldErrors: { apiKey: ['请填写 API Key'] } },
      { status: 400 },
    );
  }
  const trimmedName = (name ?? '').trim();
  const nextConfig: MediaLibraryConfig = {
    url: url.trim(),
    apiKey: effectiveKey,
    provider: normalizeMediaServerProvider(provider ?? 'jellyfin'),
    ...(trimmedName ? { name: trimmedName } : {}),
  };

  try {
    await fetchMediaLibrary(nextConfig);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '连接验证失败' },
      { status: 400 },
    );
  }

  await setUserPreference(configKey(instanceId), nextConfig);
  return NextResponse.json({ success: true });
});