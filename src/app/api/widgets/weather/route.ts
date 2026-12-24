import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import { getUserPreference, setUserPreference } from '@/lib/preferences';
import { weatherWidgetConfigSchema } from '@/lib/validation';
import {
  fetchWeather,
  fetchWeatherAtCoords,
  fetchWeatherByIp,
} from '@/lib/weather';

export const dynamic = 'force-dynamic';

type WeatherMode = 'auto' | 'manual';

interface WeatherConfig {
  /** 旧配置只有 city（无 mode），按手动城市兼容处理 */
  mode?: WeatherMode;
  city?: string;
}

const LEGACY_DEFAULT_CITY = '东营';

function configKey(instanceId: string) {
  return `widgetConfig:weather:${instanceId}`;
}

/**
 * GET /api/widgets/weather?instanceId=xxx
 * - 默认（无配置 / mode=auto）：按当前出口 IP 归属地自动定位
 * - mode=manual：使用用户保存的城市
 */
export const GET = withAuth(async (_session, req) => {
  const params = new URL(req.url).searchParams;
  const instanceId = params.get('instanceId')?.trim() ?? '';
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

  const stored = await getUserPreference<WeatherConfig | null>(
    configKey(instanceId),
    null,
  );
  // 旧配置只有 city（无 mode）：非默认城市视为用户手动设置；
  // 旧默认值「东营」视为没改过地点，升级后按新的 IP 自动定位处理
  const legacyCity = stored?.city?.trim();
  const mode: WeatherMode =
    stored?.mode ??
    (legacyCity && legacyCity !== LEGACY_DEFAULT_CITY ? 'manual' : 'auto');

  if (mode === 'manual') {
    const city = stored?.city?.trim() || LEGACY_DEFAULT_CITY;
    try {
      const weather = await fetchWeather(city);
      return NextResponse.json({
        config: { mode: 'manual', city, resolvedCity: weather.city },
        weather,
        error: null,
      });
    } catch (error) {
      return NextResponse.json({
        config: { mode: 'manual', city, resolvedCity: city },
        weather: null,
        error: error instanceof Error ? error.message : '天气获取失败',
      });
    }
  }

  // 自动定位优先使用浏览器识别出的访问者 IP 归属地（NAS 出口可能走代理），
  // 参数缺失或解析失败时再回退到服务端出口 IP
  const clientCity = (params.get('clientCity') ?? '').trim().slice(0, 40);
  const rawLat = params.get('clientLat');
  const rawLon = params.get('clientLon');
  const clientLat = rawLat ? Number(rawLat) : Number.NaN;
  const clientLon = rawLon ? Number(rawLon) : Number.NaN;
  const hasClientCoords =
    Number.isFinite(clientLat) &&
    Number.isFinite(clientLon) &&
    Math.abs(clientLat) <= 90 &&
    Math.abs(clientLon) <= 180;

  if (clientCity || hasClientCoords) {
    try {
      let weather;
      if (clientCity) {
        try {
          weather = await fetchWeather(clientCity);
        } catch (cityError) {
          if (!hasClientCoords) throw cityError;
          weather = await fetchWeatherAtCoords(
            clientLat,
            clientLon,
            clientCity,
          );
        }
      } else {
        weather = await fetchWeatherAtCoords(clientLat, clientLon, '当前位置');
      }
      return NextResponse.json({
        config: {
          mode: 'auto',
          city: weather.city,
          resolvedCity: weather.city,
        },
        weather,
        error: null,
      });
    } catch (error) {
      console.warn(
        '[weather] 客户端 IP 定位取天气失败，回退服务端 IP:',
        clientCity,
        error instanceof Error ? error.message : error,
      );
    }
  }

  try {
    const weather = await fetchWeatherByIp();
    return NextResponse.json({
      config: { mode: 'auto', city: weather.city, resolvedCity: weather.city },
      weather,
      error: null,
    });
  } catch (error) {
    return NextResponse.json({
      config: { mode: 'auto', city: '', resolvedCity: '' },
      weather: null,
      error: error instanceof Error ? error.message : '天气获取失败',
    });
  }
});

/** PUT /api/widgets/weather：保存定位方式（自动 IP / 手动城市） */
export const PUT = withAuth(async (_session, req) => {
  const body = await req.json();
  const parsed = validateBody(weatherWidgetConfigSchema, body);
  if (!parsed.ok) return parsed.response;
  const { instanceId, mode, city } = parsed.data;

  const instance = await prisma.widgetInstance.findUnique({
    where: { id: instanceId },
    select: { widgetKey: true },
  });
  if (instance?.widgetKey !== 'weather') {
    return NextResponse.json({ error: '天气实例不存在' }, { status: 404 });
  }

  if (mode === 'manual') {
    const manualCity = city?.trim() || LEGACY_DEFAULT_CITY;
    await setUserPreference(configKey(instanceId), {
      mode: 'manual',
      city: manualCity,
    });
    return NextResponse.json({
      success: true,
      config: { mode: 'manual', city: manualCity },
    });
  }

  await setUserPreference(configKey(instanceId), { mode: 'auto' });
  return NextResponse.json({
    success: true,
    config: { mode: 'auto', city: '' },
  });
});
