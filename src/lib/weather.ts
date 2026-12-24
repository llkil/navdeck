/** 常见城市兜底坐标（避免国内网络访问 Open-Meteo 地理编码不稳定） */
const CITY_COORDS: Record<string, { latitude: number; longitude: number }> = {
  东营: { latitude: 37.434, longitude: 118.674 },
  北京: { latitude: 39.9042, longitude: 116.4074 },
  上海: { latitude: 31.2304, longitude: 121.4737 },
  广州: { latitude: 23.1291, longitude: 113.2644 },
  深圳: { latitude: 22.5431, longitude: 114.0579 },
  杭州: { latitude: 30.2741, longitude: 120.1551 },
  南京: { latitude: 32.0603, longitude: 118.7969 },
  济南: { latitude: 36.6512, longitude: 117.12 },
  青岛: { latitude: 36.0671, longitude: 120.3826 },
  烟台: { latitude: 37.4638, longitude: 121.4479 },
  潍坊: { latitude: 36.7069, longitude: 119.1618 },
  天津: { latitude: 39.3434, longitude: 117.3616 },
  成都: { latitude: 30.5728, longitude: 104.0668 },
  武汉: { latitude: 30.5928, longitude: 114.3055 },
  西安: { latitude: 34.3416, longitude: 108.9398 },
  重庆: { latitude: 29.563, longitude: 106.5516 },
  苏州: { latitude: 31.2989, longitude: 120.5853 },
  厦门: { latitude: 24.4798, longitude: 118.0894 },
};

export interface IpWeatherLocation {
  /** 城市显示名（尽量使用中文，如「东营」） */
  city: string;
  latitude?: number;
  longitude?: number;
  /** 定位来源，便于排查与前端提示 */
  provider: 'vore' | 'zxinc' | 'pconline' | 'ipwho' | 'ip-sb';
}

const ipLocationCache: {
  data: IpWeatherLocation | null;
  expiresAt: number;
} = { data: null, expiresAt: 0 };
const IP_LOCATION_TTL_MS = 10 * 60 * 1000;

function normalizeIpCityName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/(市|地区|盟)$/u, '');
}

async function fetchJson(
  url: string,
  timeoutMs = 5000,
): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'NavDeck/1.0 weather-widget',
    },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

/**
 * 获取当前出口 IP 的归属地（默认自动定位）
 *
 * 优先国内接口（可按区县到城市，例如联通出口 IP 可识别为东营）；
 * 海外/国内接口都失败时回退 ipwho.is / ip.sb 的经纬度定位。
 */
export async function fetchIpLocation(): Promise<IpWeatherLocation> {
  if (ipLocationCache.data && ipLocationCache.expiresAt > Date.now()) {
    return ipLocationCache.data;
  }

  const location = await resolveIpLocation();
  ipLocationCache.data = location;
  ipLocationCache.expiresAt = Date.now() + IP_LOCATION_TTL_MS;
  return location;
}

async function resolveIpLocation(): Promise<IpWeatherLocation> {
  // 先取 ipwho.is（同时给国家码与经纬度），用于海外 IP 直接定位，
  // 也避免国内接口对代理/海外出口只给省级名字却没有坐标导致后续失败
  let intl: IpWeatherLocation | null = null;
  let isChinaIp = false;
  try {
    const json = await fetchJson('https://ipwho.is/');
    if (json.success !== false && typeof json.city === 'string' && json.city) {
      intl = {
        city: json.city,
        latitude: typeof json.latitude === 'number' ? json.latitude : undefined,
        longitude:
          typeof json.longitude === 'number' ? json.longitude : undefined,
        provider: 'ipwho',
      };
      const countryCode =
        typeof json.country_code === 'string' ? json.country_code : '';
      isChinaIp = countryCode === 'CN';
      if (countryCode && !isChinaIp) return intl;
    }
  } catch (error) {
    console.warn(
      '[weather] ipwho 查询失败:',
      error instanceof Error ? error.message : error,
    );
  }

  // 中国 IP 优先用国内 IP 库拿到地级市（如 61.162.x.x → 东营），
  // 国外 IP 库对中国出口 IP 往往只到济南等骨干节点
  if (isChinaIp || !intl) {
    // 1) zxinc：country 形如「中国–山东–东营」或「中国–北京」
    try {
      const json = await fetchJson('https://ip.zxinc.org/api.php?type=json');
      const data = json.data as
        | { country?: string; location?: string }
        | undefined;
      const raw = (data?.location || data?.country || '')
        .replace(/\s+\S+$/u, '')
        .trim();
      const parts = raw
        .split(/[–—-]/u)
        .map(normalizeIpCityName)
        .filter(Boolean);
      if (json.code === 0 && parts[0] === '中国') {
        const city =
          parts.length >= 3
            ? parts[parts.length - 1]
            : parts.length === 2
              ? parts[1]
              : '';
        if (city) {
          return { city, provider: 'zxinc' };
        }
      }
    } catch (error) {
      console.warn(
        '[weather] zxinc 查询失败:',
        error instanceof Error ? error.message : error,
      );
    }

    // 2) pconline：返回 GBK 编码 JSON，按 GB18030 解码后取 city（如「东营市」）
    try {
      const res = await fetch(
        'https://whois.pconline.com.cn/ipJson.jsp?json=true',
        {
          signal: AbortSignal.timeout(5000),
          headers: { 'User-Agent': 'NavDeck/1.0 weather-widget' },
          cache: 'no-store',
        },
      );
      if (res.ok) {
        const text = new TextDecoder('gb18030').decode(await res.arrayBuffer());
        const json = JSON.parse(text) as {
          city?: string;
          pro?: string;
          country?: string;
        };
        const raw = json.city || '';
        if (raw && (!json.country || json.country.includes('中国'))) {
          return { city: normalizeIpCityName(raw), provider: 'pconline' };
        }
      }
    } catch (error) {
      console.warn(
        '[weather] pconline 查询失败:',
        error instanceof Error ? error.message : error,
      );
    }

    // 3) vore.top：国内 IP 库（部分网络超时较快放弃），带区县与坐标
    try {
      const json = await fetchJson('https://api.vore.top/api/IPdata', 3500);
      const ipdata = json.ipdata as
        | { info1?: string; info2?: string; info3?: string }
        | undefined;
      const detail = json.detail as
        | { city?: string; latitude?: string; longitude?: string }
        | undefined;
      const raw = detail?.city || ipdata?.info2 || ipdata?.info1;
      if (json.code === 200 && raw) {
        const lat = Number(detail?.latitude);
        const lon = Number(detail?.longitude);
        return {
          city: normalizeIpCityName(raw),
          latitude: Number.isFinite(lat) && lat !== 0 ? lat : undefined,
          longitude: Number.isFinite(lon) && lon !== 0 ? lon : undefined,
          provider: 'vore',
        };
      }
    } catch {}
  }

  // 国内接口都拿不到时，退回带经纬度的 ipwho.is（海外或仅到省级的情况）
  if (intl) return intl;

  // 最后兜底 ip.sb
  try {
    const json = await fetchJson('https://api.ip.sb/geoip');
    if (typeof json.city === 'string' && json.city) {
      return {
        city: json.city,
        latitude: typeof json.latitude === 'number' ? json.latitude : undefined,
        longitude:
          typeof json.longitude === 'number' ? json.longitude : undefined,
        provider: 'ip-sb',
      };
    }
  } catch (error) {
    console.warn(
      '[weather] ip.sb 查询失败:',
      error instanceof Error ? error.message : error,
    );
  }

  throw new Error('无法获取当前 IP 归属地，请手动设置城市');
}

export interface WeatherData {
  city: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  label: string;
  icon: string;
  high: number;
  low: number;
  updatedAt: string;
}

interface WeatherFetchResult {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
    weather_code?: number;
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
}

interface GeocodeResult {
  results?: Array<{
    name?: string;
    latitude?: number;
    longitude?: number;
    admin1?: string;
  }>;
}

/** WMO 天气码 → 中文描述与图标 */
export function describeWeatherCode(code: number): {
  label: string;
  icon: string;
} {
  if (code === 0) return { label: '晴', icon: '☀️' };
  if (code === 1 || code === 2) return { label: '多云', icon: '⛅' };
  if (code === 3) return { label: '阴', icon: '☁️' };
  if (code === 45 || code === 48) return { label: '雾', icon: '🌫️' };
  if (code >= 51 && code <= 57) return { label: '毛毛雨', icon: '🌦️' };
  if (code >= 61 && code <= 67) return { label: '雨', icon: '🌧️' };
  if (code >= 71 && code <= 77) return { label: '雪', icon: '❄️' };
  if (code >= 80 && code <= 82) return { label: '阵雨', icon: '🌦️' };
  if (code === 85 || code === 86) return { label: '阵雪', icon: '🌨️' };
  if (code >= 95 && code <= 99) return { label: '雷阵雨', icon: '⛈️' };
  return { label: '未知', icon: '🌡️' };
}

const weatherCache = new Map<
  string,
  { data: WeatherData; expiresAt: number }
>();
const geocodeCache = new Map<
  string,
  { lat: number; lon: number; name: string; expiresAt: number }
>();
const WEATHER_TTL_MS = 10 * 60 * 1000;
const GEOCODE_TTL_MS = 24 * 60 * 60 * 1000;

async function resolveCityCoords(city: string): Promise<{
  lat: number;
  lon: number;
  name: string;
}> {
  const key = city.trim();
  const preset = CITY_COORDS[key];
  if (preset) return { lat: preset.latitude, lon: preset.longitude, name: key };

  const cached = geocodeCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { lat: cached.lat, lon: cached.lon, name: cached.name };
  }

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', key);
  url.searchParams.set('count', '1');
  url.searchParams.set('language', 'zh');
  url.searchParams.set('format', 'json');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('城市查询失败');
  const json = (await res.json()) as GeocodeResult;
  const hit = json.results?.[0];
  if (
    !hit ||
    typeof hit.latitude !== 'number' ||
    typeof hit.longitude !== 'number'
  ) {
    throw new Error('没有找到这个城市');
  }
  const name = hit.name ?? key;
  geocodeCache.set(key, {
    lat: hit.latitude,
    lon: hit.longitude,
    name,
    expiresAt: Date.now() + GEOCODE_TTL_MS,
  });
  return { lat: hit.latitude, lon: hit.longitude, name };
}

async function fetchWeatherAt(
  lat: number,
  lon: number,
  name: string,
  cacheKey: string,
): Promise<WeatherData> {
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set(
    'current',
    'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code',
  );
  url.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min');
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', '1');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('天气服务暂时不可用');
  const json = (await res.json()) as WeatherFetchResult;
  const current = json.current;
  if (!current || typeof current.temperature_2m !== 'number') {
    throw new Error('天气数据格式异常');
  }
  const code = current.weather_code ?? 0;
  const { label, icon } = describeWeatherCode(code);
  const data: WeatherData = {
    city: name,
    temperature: Math.round(current.temperature_2m),
    apparentTemperature: Math.round(
      current.apparent_temperature ?? current.temperature_2m,
    ),
    humidity: Math.round(current.relative_humidity_2m ?? 0),
    windSpeed: Math.round(current.wind_speed_10m ?? 0),
    weatherCode: code,
    label,
    icon,
    high: Math.round(
      json.daily?.temperature_2m_max?.[0] ?? current.temperature_2m,
    ),
    low: Math.round(
      json.daily?.temperature_2m_min?.[0] ?? current.temperature_2m,
    ),
    updatedAt: new Date().toISOString(),
  };
  weatherCache.set(cacheKey, {
    data,
    expiresAt: Date.now() + WEATHER_TTL_MS,
  });
  return data;
}

/** 从 Open-Meteo 获取指定城市的当前天气（无需 API Key） */
export async function fetchWeather(city: string): Promise<WeatherData> {
  const normalized = city.trim();
  if (!normalized) throw new Error('请填写城市名');
  const cacheKey = normalized.toLowerCase();
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const coords = await resolveCityCoords(normalized);
  return fetchWeatherAt(coords.lat, coords.lon, coords.name, cacheKey);
}

/** 按客户端识别出的 IP 经纬度取天气（自动定位由浏览器先识别当前出口 IP） */
export async function fetchWeatherAtCoords(
  lat: number,
  lon: number,
  city: string,
): Promise<WeatherData> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error('坐标无效');
  }
  const name = city.trim() || '当前位置';
  const cacheKey = `coords:${lat.toFixed(3)},${lon.toFixed(3)}:${name.toLowerCase()}`;
  return fetchWeatherAt(lat, lon, name, cacheKey);
}

/** 按当前出口 IP 的归属地获取天气（默认自动定位） */
export async function fetchWeatherByIp(): Promise<WeatherData> {
  const location = await fetchIpLocation();
  const cacheKey = `ip:${location.city}:${location.latitude ?? ''},${location.longitude ?? ''}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  let lat = location.latitude;
  let lon = location.longitude;
  let name = location.city;
  try {
    const coords = await resolveCityCoords(location.city);
    // 国内 IP 接口给的城市名优先用它的坐标/显示名；若地理编码误匹配到
    // 同名小地名（如「东营」），仅在已有预设或海外坐标明显偏离时才用坐标兜底
    lat = coords.lat;
    lon = coords.lon;
    name = coords.name;
  } catch (error) {
    console.warn(
      '[weather] IP 城市坐标解析失败:',
      location.city,
      location.provider,
      error instanceof Error ? error.message : error,
    );
    if (typeof lat !== 'number' || typeof lon !== 'number') {
      throw error;
    }
  }
  if (typeof lat !== 'number' || typeof lon !== 'number') {
    throw new Error('无法解析当前 IP 所在地坐标');
  }
  return fetchWeatherAt(lat, lon, name, cacheKey);
}
