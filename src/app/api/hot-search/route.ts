import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api';
import { fetchBaiduHotSearch, type HotSearchItem } from '@/lib/hot-search';

export const dynamic = 'force-dynamic';

/** 服务端缓存 10 分钟，避免每次打开首页都打百度接口 */
const CACHE_TTL_MS = 10 * 60 * 1000;

interface HotSearchCache {
  items: HotSearchItem[];
  fetchedAt: number;
}

let cache: HotSearchCache | null = null;
let inflight: Promise<HotSearchCache> | null = null;

async function loadHotSearch(): Promise<HotSearchCache> {
  const now = Date.now();
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache;
  }
  if (!inflight) {
    inflight = fetchBaiduHotSearch()
      .then((items) => {
        if (items.length > 0) {
          cache = { items, fetchedAt: Date.now() };
        }
        return cache ?? { items, fetchedAt: Date.now() };
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** GET /api/hot-search：当天百度实时热搜（带 10 分钟服务端缓存） */
export const GET = withAuth(async () => {
  try {
    const result = await loadHotSearch();
    return NextResponse.json({
      items: result.items,
      updatedAt: new Date(result.fetchedAt).toISOString(),
    });
  } catch (error) {
    // 抓取失败时优先返回上次成功缓存，避免首页热点直接消失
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
        error: error instanceof Error ? error.message : '热搜获取失败',
      },
      { status: 502 },
    );
  }
});
