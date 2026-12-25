import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api';
import {
  fetchBaiduHotSearch,
  fetchWeiboHotSearch,
  type HotSearchItem,
} from '@/lib/hot-search';

export const dynamic = 'force-dynamic';

/** 服务端缓存 30 分钟（热点新闻每半小时更新一次） */
const CACHE_TTL_MS = 30 * 60 * 1000;

type HotSource = 'baidu' | 'weibo';

interface HotSearchCache {
  items: HotSearchItem[];
  fetchedAt: number;
}

const caches: Record<HotSource, HotSearchCache | null> = {
  baidu: null,
  weibo: null,
};
const inflight: Record<HotSource, Promise<HotSearchCache> | null> = {
  baidu: null,
  weibo: null,
};

const fetchers: Record<HotSource, () => Promise<HotSearchItem[]>> = {
  baidu: fetchBaiduHotSearch,
  weibo: fetchWeiboHotSearch,
};

function normalizeSource(value: string | null): HotSource {
  return value === 'weibo' ? 'weibo' : 'baidu';
}

async function loadHotSearch(source: HotSource): Promise<HotSearchCache> {
  const now = Date.now();
  const cache = caches[source];
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache;
  }
  if (!inflight[source]) {
    inflight[source] = fetchers[source]()
      .then((items) => {
        if (items.length > 0) {
          caches[source] = { items, fetchedAt: Date.now() };
        }
        return caches[source] ?? { items, fetchedAt: Date.now() };
      })
      .finally(() => {
        inflight[source] = null;
      });
  }
  return inflight[source];
}

/** GET /api/hot-search?source=baidu|weibo：当天实时热搜（各带 30 分钟服务端缓存） */
export const GET = withAuth(async (_session, request) => {
  const url = new URL(request.url);
  const source = normalizeSource(url.searchParams.get('source'));
  const label = source === 'weibo' ? '微博热搜' : '百度热搜';
  try {
    const result = await loadHotSearch(source);
    return NextResponse.json({
      items: result.items,
      updatedAt: new Date(result.fetchedAt).toISOString(),
    });
  } catch (error) {
    // 抓取失败时优先返回上次成功缓存，避免首页热点直接消失
    const cache = caches[source];
    if (cache) {
      return NextResponse.json({
        items: cache.items,
        updatedAt: new Date(cache.fetchedAt).toISOString(),
        stale: true,
      });
    }
    return NextResponse.json(
      {
        items: [],
        error: error instanceof Error ? error.message : `${label}获取失败`,
      },
      { status: 502 },
    );
  }
});
