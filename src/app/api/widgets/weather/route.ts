import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import { getUserPreference, setUserPreference } from '@/lib/preferences';
import { weatherWidgetConfigSchema } from '@/lib/validation';
import { fetchWeather } from '@/lib/weather';

export const dynamic = 'force-dynamic';

interface WeatherConfig {
  city: string;
}

const DEFAULT_CITY = '东营';

function configKey(instanceId: string) {
  return `widgetConfig:weather:${instanceId}`;
}

/** GET /api/widgets/weather?instanceId=xxx：读取配置并返回天气 */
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
  if (instance?.widgetKey !== 'weather') {
    return NextResponse.json({ error: '天气实例不存在' }, { status: 404 });
  }

  const config =
    (await getUserPreference<WeatherConfig | null>(
      configKey(instanceId),
      null,
    )) ?? { city: DEFAULT_CITY };
  const city = config.city || DEFAULT_CITY;

  try {
    const weather = await fetchWeather(city);
    return NextResponse.json({ config: { city }, weather, error: null });
  } catch (error) {
    return NextResponse.json({
      config: { city },
      weather: null,
      error: error instanceof Error ? error.message : '天气获取失败',
    });
  }
});

/** PUT /api/widgets/weather：保存城市配置 */
export const PUT = withAuth(async (_session, req) => {
  const body = await req.json();
  const parsed = validateBody(weatherWidgetConfigSchema, body);
  if (!parsed.ok) return parsed.response;
  const { instanceId, city } = parsed.data;

  const instance = await prisma.widgetInstance.findUnique({
    where: { id: instanceId },
    select: { widgetKey: true },
  });
  if (instance?.widgetKey !== 'weather') {
    return NextResponse.json({ error: '天气实例不存在' }, { status: 404 });
  }

  await setUserPreference(configKey(instanceId), { city });
  return NextResponse.json({ success: true });
});