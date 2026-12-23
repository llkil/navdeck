import { describe, expect, it } from 'vitest';
import { parseFeedXml } from './rss';

describe('parseFeedXml', () => {
  it('解析 RSS 2.0 内容', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <title>科技新闻</title>
        <item><title>第一条</title><link>https://example.com/a</link><pubDate>Wed, 23 Dec 2026 08:00:00 GMT</pubDate></item>
        <item><title>第二条</title><link>https://example.com/b</link></item>
      </channel></rss>`;
    const feed = parseFeedXml(xml, 'https://example.com/rss.xml');
    expect(feed.title).toBe('科技新闻');
    expect(feed.items).toHaveLength(2);
    expect(feed.items[0]).toMatchObject({
      title: '第一条',
      link: 'https://example.com/a',
    });
  });

  it('解析 Atom 内容并过滤非法链接', () => {
    const xml = `<feed xmlns="http://www.w3.org/2005/Atom">
      <title>Atom 源</title>
      <entry><title>正常</title><link href="https://example.org/post" /><updated>2026-12-23T08:00:00Z</updated></entry>
      <entry><title>非法</title><link href="javascript:alert(1)" /></entry>
    </feed>`;
    const feed = parseFeedXml(xml, 'https://example.org/feed.xml');
    expect(feed.title).toBe('Atom 源');
    expect(feed.items).toHaveLength(1);
    expect(feed.items[0].link).toBe('https://example.org/post');
  });
});