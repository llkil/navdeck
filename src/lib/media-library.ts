export type MediaServerProvider = 'jellyfin' | 'emby' | 'movieclaw' | 'custom';

export interface MediaLibraryConfig {
  url: string;
  apiKey: string;
  provider?: MediaServerProvider;
  /** 自定义显示名称（留空则使用服务类型的默认名） */
  name?: string;
  /** 摘要/海报轮播间隔（秒），0 表示不自动轮播；默认 10 */
  slideIntervalSec?: number;
}

/** 轮播间隔可选值（秒）：0 = 关闭自动轮播 */
export const MEDIA_SLIDE_INTERVAL_OPTIONS = [0, 5, 10, 15, 30] as const;
export const MEDIA_SLIDE_INTERVAL_DEFAULT_SEC = 10;

/** 归一化轮播间隔：只接受预设档位，其余一律回退默认 10 秒 */
export function normalizeMediaSlideIntervalSec(value: unknown): number {
  return typeof value === 'number' &&
    (MEDIA_SLIDE_INTERVAL_OPTIONS as readonly number[]).includes(value)
    ? value
    : MEDIA_SLIDE_INTERVAL_DEFAULT_SEC;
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

/** 随机挑出的影片 / 剧集（卡片上的摘要与推荐用） */
export interface MediaHighlightItem {
  id: string;
  title: string;
  year: number | null;
  kind: 'movie' | 'series';
  rating: number | null;
  overview: string | null;
  genres: string[];
  hasPoster: boolean;
}

export interface MediaLibraryHighlights {
  /** 顶部摘要展示的那一部（随机） */
  spotlight: MediaHighlightItem | null;
  /** 下方随机推荐列表 */
  recommendations: MediaHighlightItem[];
}

function toHighlightItem(raw: unknown): MediaHighlightItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = typeof item.Id === 'string' ? item.Id.trim() : '';
  const title = typeof item.Name === 'string' ? item.Name.trim() : '';
  if (!id || !title) return null;
  const yearRaw = Number(item.ProductionYear);
  const ratingRaw = Number(item.CommunityRating);
  const overview =
    typeof item.Overview === 'string' && item.Overview.trim()
      ? item.Overview.trim()
      : null;
  const genres = Array.isArray(item.Genres)
    ? item.Genres.filter((g): g is string => typeof g === 'string').slice(0, 3)
    : [];
  const imageTags = item.ImageTags as Record<string, unknown> | undefined;
  return {
    id,
    title,
    year:
      Number.isFinite(yearRaw) && yearRaw > 1900 ? Math.round(yearRaw) : null,
    kind: item.Type === 'Series' ? 'series' : 'movie',
    rating:
      Number.isFinite(ratingRaw) && ratingRaw > 0
        ? Math.round(ratingRaw * 10) / 10
        : null,
    overview,
    genres,
    hasPoster:
      typeof imageTags?.Primary === 'string' && imageTags.Primary !== '',
  };
}

function randomItemsUrl(
  base: string,
  apiKey: string,
  limit: number,
  userId?: string,
): string {
  const path = userId
    ? `${base}/Users/${encodeURIComponent(userId)}/Items`
    : `${base}/Items`;
  const url = new URL(path);
  url.searchParams.set('SortBy', 'Random');
  url.searchParams.set('Recursive', 'true');
  url.searchParams.set('IncludeItemTypes', 'Movie,Series');
  url.searchParams.set(
    'Fields',
    'Overview,ProductionYear,CommunityRating,Genres',
  );
  url.searchParams.set('ImageTypeLimit', '1');
  url.searchParams.set('EnableImageTypes', 'Primary');
  url.searchParams.set('Limit', String(limit));
  url.searchParams.set('api_key', apiKey);
  return String(url);
}

/**
 * 随机拉取若干部影片/剧集，用于卡片上的「随机摘要 + 随机推荐」。
 *
 * Jellyfin / Emby / MovieClaw 都支持 /Items 的 SortBy=Random；
 * 真 Jellyfin 10.x 的 /Items 往往要带 userId，所以第一个请求失败或被拒绝时
 * 再从 /Users/Public（匿名）或 /Users 取一个用户 id 重试 /Users/{id}/Items。
 */
export async function fetchMediaHighlights(
  config: MediaLibraryConfig,
  limit = 16,
): Promise<MediaLibraryHighlights> {
  const base = config.url.trim().replace(/\/+$/, '');
  const count = Math.min(24, Math.max(1, limit));
  const headers = {
    Accept: 'application/json',
    'X-Emby-Token': config.apiKey,
  };
  const load = async (userId?: string) => {
    const res = await fetch(
      randomItemsUrl(base, config.apiKey, count, userId),
      {
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
        headers,
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { Items?: unknown };
    return Array.isArray(data.Items) ? data.Items : null;
  };

  let rawItems: unknown[] | null = null;
  try {
    rawItems = await load();
    if (!rawItems || rawItems.length === 0) {
      let userId: string | undefined;
      try {
        const pub = await fetch(`${base}/Users/Public`, {
          signal: AbortSignal.timeout(6000),
          cache: 'no-store',
          headers,
        });
        if (pub.ok) {
          const users = (await pub.json()) as Array<{ Id?: unknown }>;
          if (Array.isArray(users) && typeof users[0]?.Id === 'string') {
            userId = users[0].Id;
          }
        }
      } catch {
        // 继续尝试用 /Users 兜底
      }
      if (!userId) {
        try {
          const all = await fetch(`${base}/Users`, {
            signal: AbortSignal.timeout(6000),
            cache: 'no-store',
            headers,
          });
          if (all.ok) {
            const users = (await all.json()) as Array<{ Id?: unknown }>;
            if (Array.isArray(users) && typeof users[0]?.Id === 'string') {
              userId = users[0].Id;
            }
          }
        } catch {
          // 没有可取的用户列表
        }
      }
      rawItems = userId ? await load(userId) : null;
    }
  } catch {
    return { spotlight: null, recommendations: [] };
  }

  const seen = new Set<string>();
  const items: MediaHighlightItem[] = [];
  for (const raw of rawItems ?? []) {
    const item = toHighlightItem(raw);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
  }
  if (items.length === 0) return { spotlight: null, recommendations: [] };
  return { spotlight: items[0], recommendations: items.slice(1) };
}
