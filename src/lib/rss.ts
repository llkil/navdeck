import * as cheerio from 'cheerio';

export interface RssFeedItem {
  title: string;
  link: string;
  publishedAt?: string;
  summary?: string;
}

export interface ParsedFeed {
  title: string;
  items: RssFeedItem[];
}

const MAX_FEED_BYTES = 512 * 1024;
const MAX_ITEMS = 8;

function normalizeLink(raw: string, baseUrl: string): string {
  try {
    const url = new URL(raw, baseUrl);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.toString();
    }
  } catch {
    // 非法链接直接丢弃
  }
  return '';
}

/** 解析 RSS 2.0 / Atom XML，返回标题与最多 8 条内容 */
export function parseFeedXml(xml: string, baseUrl: string): ParsedFeed {
  const $ = cheerio.load(xml, { xmlMode: true });
  const feedTitle =
    $('feed > title').first().text().trim() ||
    $('channel > title').first().text().trim() ||
    'RSS 订阅';

  const items: RssFeedItem[] = [];
  const pushItem = (
    title: string,
    link: string,
    publishedAt?: string,
    summary?: string,
  ) => {
    const cleanTitle = title.replace(/\s+/g, ' ').trim();
    if (!cleanTitle || !link) return;
    items.push({
      title: cleanTitle,
      link,
      publishedAt: publishedAt?.trim() || undefined,
      summary: summary?.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 180) || undefined,
    });
  };

  // RSS 2.0 <item>
  $('item').each((_, el) => {
    const node = $(el);
    const title = node.find('title').first().text();
    const linkText = node.find('link').first().text().trim();
    const guid = node.find('guid').first().text().trim();
    const link = normalizeLink(linkText || guid, baseUrl);
    pushItem(
      title,
      link,
      node.find('pubDate').first().text(),
      node.find('description').first().text(),
    );
  });

  // Atom <entry>
  if (items.length === 0) {
    $('entry').each((_, el) => {
      const node = $(el);
      const title = node.find('title').first().text();
      const linkEl = node.find('link').first();
      const href = linkEl.attr('href') ?? linkEl.text().trim();
      const link = normalizeLink(href, baseUrl);
      pushItem(
        title,
        link,
        node.find('updated').first().text() || node.find('published').first().text(),
        node.find('summary').first().text(),
      );
    });
  }

  return {
    title: feedTitle.slice(0, 80),
    items: items.slice(0, MAX_ITEMS),
  };
}

/** 拉取并解析远程 RSS / Atom 订阅 */
export async function fetchRssFeed(
  rawUrl: string,
  limit = 5,
): Promise<ParsedFeed> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error('订阅地址格式不正确');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('订阅地址只支持 http/https');
  }

  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers: {
      'User-Agent': 'NavDeck/1.0 RSS Reader',
      Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
    },
    redirect: 'follow',
  });
  if (!res.ok) {
    throw new Error(`订阅拉取失败（HTTP ${res.status}）`);
  }
  const text = await res.text();
  if (text.length > MAX_FEED_BYTES) {
    throw new Error('订阅内容过大');
  }
  const parsed = parseFeedXml(text, url.toString());
  return {
    title: parsed.title,
    items: parsed.items.slice(0, Math.max(1, Math.min(limit, MAX_ITEMS))),
  };
}