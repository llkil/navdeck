export type MediaServerProvider = 'jellyfin' | 'emby';

export interface MediaLibraryConfig {
  url: string;
  apiKey: string;
  provider?: MediaServerProvider;
}

export interface MediaLibraryStats {
  movies: number;
  series: number;
  episodes: number;
  provider: MediaServerProvider;
}

function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

/** 拉取 Jellyfin / Emby 媒体库数量（/Items/Counts） */
export async function fetchMediaLibrary(
  config: MediaLibraryConfig,
): Promise<MediaLibraryStats> {
  const base = config.url.trim().replace(/\/+$/, '');
  const provider = config.provider ?? 'jellyfin';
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
    throw new Error(
      `媒体服务器返回 HTTP ${res.status}，请检查地址与 API Key`,
    );
  }
  const data = (await res.json()) as Record<string, unknown>;
  return {
    movies: toNumber(data.MovieCount),
    series: toNumber(data.SeriesCount),
    episodes: toNumber(data.EpisodeCount),
    provider,
  };
}