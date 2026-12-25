/**
 * 百度热搜（实时热点榜）抓取与解析
 *
 * 数据源：https://top.baidu.com/api/board?platform=pc&tab=realtime
 * 该接口返回 JSON，cards[0].content 为按热度排序的 50 条热搜。
 */

export interface HotSearchItem {
  title: string;
  /** 热搜搜索链接（百度搜索跳转） */
  url: string;
  /** 热度值（原始数字字符串） */
  hot: string | null;
  /** 角标：热 / 新 等，无角标时为 null */
  badge: string | null;
}

const BAIDU_HOT_URL =
  'https://top.baidu.com/api/board?platform=pc&tab=realtime';
const REQUEST_TIMEOUT_MS = 8000;
const MAX_ITEMS = 24;

/** 解析百度热搜接口返回的 JSON，过滤无效条目并截取前 MAX_ITEMS 条 */
export function parseBaiduHotBoard(payload: unknown): HotSearchItem[] {
  if (!payload || typeof payload !== 'object') return [];
  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return [];
  const cards = (data as { cards?: unknown }).cards;
  if (!Array.isArray(cards) || cards.length === 0) return [];
  const first = cards[0] as { content?: unknown } | null;
  const content = first?.content;
  if (!Array.isArray(content)) return [];

  const items: HotSearchItem[] = [];
  for (const raw of content) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, unknown>;
    const title =
      typeof entry.word === 'string'
        ? entry.word.trim()
        : typeof entry.query === 'string'
          ? entry.query.trim()
          : '';
    if (!title) continue;
    const url =
      typeof entry.url === 'string' && entry.url.startsWith('http')
        ? entry.url
        : typeof entry.rawUrl === 'string' && entry.rawUrl.startsWith('http')
          ? entry.rawUrl
          : `https://www.baidu.com/s?wd=${encodeURIComponent(title)}`;
    const hot =
      typeof entry.hotScore === 'string' || typeof entry.hotScore === 'number'
        ? String(entry.hotScore)
        : null;
    const rawBadge =
      typeof entry.newHotName === 'string' ? entry.newHotName.trim() : '';
    let badge: string | null = null;
    if (rawBadge && rawBadge !== '0') badge = rawBadge.slice(0, 1);
    else if (entry.hotTag === '1') badge = '热';
    items.push({ title, url, hot, badge });
    if (items.length >= MAX_ITEMS) break;
  }
  return items;
}

/** 抓取百度实时热搜榜 */
export async function fetchBaiduHotSearch(): Promise<HotSearchItem[]> {
  const res = await fetch(BAIDU_HOT_URL, {
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      Referer: 'https://top.baidu.com/board?tab=realtime',
      Accept: 'application/json, text/plain, */*',
    },
  });
  if (!res.ok) {
    throw new Error(`百度热搜接口返回 ${res.status}`);
  }
  const payload = (await res.json()) as unknown;
  return parseBaiduHotBoard(payload);
}

/* ------------------------------------------------------------------ */
/* 微博热搜                                                            */
/* ------------------------------------------------------------------ */

const WEIBO_HOT_URL = 'https://weibo.com/ajax/side/hotSearch';

/**
 * 解析微博热搜接口返回的 JSON。
 *
 * 数据源：https://weibo.com/ajax/side/hotSearch
 * data.realtime 为按热度排序的 50 条；word/note 为词条，num 为热度，
 * label_name / small_icon_desc 为角标（热 / 新 / 沸 / 爆）。
 */
export function parseWeiboHotBoard(payload: unknown): HotSearchItem[] {
  if (!payload || typeof payload !== 'object') return [];
  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return [];
  const realtime = (data as { realtime?: unknown }).realtime;
  if (!Array.isArray(realtime)) return [];

  const items: HotSearchItem[] = [];
  for (const raw of realtime) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, unknown>;
    const title =
      typeof entry.word === 'string'
        ? entry.word.trim()
        : typeof entry.note === 'string'
          ? entry.note.trim()
          : '';
    if (!title) continue;
    const isTopic = entry.topic_flag === 1 || entry.topic_flag === '1';
    const query = isTopic ? `#${title}#` : title;
    const url = `https://s.weibo.com/weibo?q=${encodeURIComponent(query)}`;
    const hot =
      typeof entry.num === 'number' || typeof entry.num === 'string'
        ? String(entry.num)
        : null;
    const rawBadge =
      typeof entry.label_name === 'string'
        ? entry.label_name.trim()
        : typeof entry.small_icon_desc === 'string'
          ? entry.small_icon_desc.trim()
          : '';
    const badge = rawBadge ? rawBadge.slice(0, 1) : null;
    items.push({ title, url, hot, badge });
    if (items.length >= MAX_ITEMS) break;
  }
  return items;
}

/** 抓取微博实时热搜榜 */
export async function fetchWeiboHotSearch(): Promise<HotSearchItem[]> {
  const res = await fetch(WEIBO_HOT_URL, {
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      Referer: 'https://weibo.com/',
      Accept: 'application/json, text/plain, */*',
    },
  });
  if (!res.ok) {
    throw new Error(`微博热搜接口返回 ${res.status}`);
  }
  const payload = (await res.json()) as unknown;
  return parseWeiboHotBoard(payload);
}
