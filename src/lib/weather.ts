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

const weatherCache = new Map<string, { data: WeatherData; expiresAt: number }>();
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

/** 从 Open-Meteo 获取当前天气（无需 API Key） */
export async function fetchWeather(city: string): Promise<WeatherData> {
  const normalized = city.trim();
  if (!normalized) throw new Error('请填写城市名');
  const cacheKey = normalized.toLowerCase();
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const coords = await resolveCityCoords(normalized);
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(coords.lat));
  url.searchParams.set('longitude', String(coords.lon));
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
    city: coords.name,
    temperature: Math.round(current.temperature_2m),
    apparentTemperature: Math.round(
      current.apparent_temperature ?? current.temperature_2m,
    ),
    humidity: Math.round(current.relative_humidity_2m ?? 0),
    windSpeed: Math.round(current.wind_speed_10m ?? 0),
    weatherCode: code,
    label,
    icon,
    high: Math.round(json.daily?.temperature_2m_max?.[0] ?? current.temperature_2m),
    low: Math.round(json.daily?.temperature_2m_min?.[0] ?? current.temperature_2m),
    updatedAt: new Date().toISOString(),
  };
  weatherCache.set(cacheKey, {
    data,
    expiresAt: Date.now() + WEATHER_TTL_MS,
  });
  return data;
}