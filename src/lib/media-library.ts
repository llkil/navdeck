export type MediaServerProvider = 'jellyfin' | 'emby' | 'movieclaw' | 'custom';

export interface MediaLibraryConfig {
  url: string;
  apiKey: string;
  provider?: MediaServerProvider;
  /** 自定义显示名称（留空则使用服务类型的默认名） */
  name?: string;
}

export interface MediaLibraryStats {
  movies: number;
  series: number;
  episodes: number;
  provider: MediaServerProvider;
}

/** 服务类型默认显示名（MovieClaw 等 Jellyfin 兼容服务共用同一套统计接口） */
export const MEDIA_SERVER_LABELS: Record<MediaServerProvider, string> = {
  jellyfin: 'Jellyfin',
  emby: 'Emby',
  movieclaw: 'MovieClaw',
  custom: '媒体库',
};

export function normalizeMediaServerProvider(
  value: unknown,
): MediaServerProvider {
  if (value === 'emby' || value === 'movieclaw' || value === 'custom') {
    return value;
  }
  return 'jellyfin';
}

/** 卡片上展示的名称：优先自定义名称，其次服务类型默认名 */
export function mediaServerDisplayName(
  provider: MediaServerProvider | undefined,
  name?: string | null,
): string {
  const custom = (name ?? '').trim();
  if (custom) return custom;
  return MEDIA_SERVER_LABELS[normalizeMediaServerProvider(provider)];
}

function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

/** 登录时声明的客户端身份（Jellyfin 协议要求四个键齐全，顺序 Client→DeviceId→Device→Version） */
const AUTH_HEADER =
  'MediaBrowser Client="NavDeck", Device="NavDeck", DeviceId="navdeck-media", Version="1.0"';

/**
 * 用账号密码登录 Jellyfin 兼容服务，换取设备访问令牌（AccessToken）。
 * MovieClaw 没有「API Key」页面，令牌只能由 /Users/AuthenticateByName 登录签发；
 * 同一 DeviceId 重复登录会吊销旧令牌，因此每次保存配置都会拿到最新可用的令牌。
 */
export async function authenticateMediaServer(
  baseUrl: string,
  username: string,
  password: string,
): Promise<string> {
  const base = baseUrl.trim().replace(/\/+$/, '');
  let url: URL;
  try {
    url = new URL(`${base}/Users/AuthenticateByName`);
  } catch {
    throw new Error('媒体服务器地址格式不正确');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('媒体服务器地址仅支持 http/https');
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: AUTH_HEADER,
        'X-Emby-Authorization': AUTH_HEADER,
      },
      body: JSON.stringify({ Username: username.trim(), Pw: password }),
    });
  } catch {
    throw new Error('连接媒体服务器失败或超时');
  }
  if (res.status === 401 || res.status === 403) {
    throw new Error('用户名或密码不正确');
  }
  if (!res.ok) {
    throw new Error(`登录媒体服务器返回 HTTP ${res.status}`);
  }
  const data = (await res.json()) as { AccessToken?: unknown };
  const token =
    typeof data.AccessToken === 'string' ? data.AccessToken.trim() : '';
  if (!token) {
    throw new Error('登录成功但未返回访问令牌');
  }
  return token;
}

/** 拉取媒体库数量（/Items/Counts：Jellyfin / Emby / MovieClaw 均兼容） */
export async function fetchMediaLibrary(
  config: MediaLibraryConfig,
): Promise<MediaLibraryStats> {
  const base = config.url.trim().replace(/\/+$/, '');
  const provider = normalizeMediaServerProvider(config.provider);
  let url: URL;
  try {
    url = new URL(`${base}/Items/Counts`);
  } catch {
    throw new Error('媒体服务器地址格式不正确');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('媒体服务器地址仅支持 http/https');
  }
  url.searchParams.set('api_key', config.apiKey);

  let res: Response;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'X-Emby-Token': config.apiKey,
      },
    });
  } catch {
    throw new Error('连接媒体服务器失败或超时');
  }
  if (!res.ok) {
    throw new Error(`媒体服务器返回 HTTP ${res.status}，请检查地址与 API Key`);
  }
  const data = (await res.json()) as Record<string, unknown>;
  return {
    movies: toNumber(data.MovieCount),
    series: toNumber(data.SeriesCount),
    episodes: toNumber(data.EpisodeCount),
    provider,
  };
}
