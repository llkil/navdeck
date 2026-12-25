import { describe, expect, it } from 'vitest';
import { parseBaiduHotBoard, parseWeiboHotBoard } from './hot-search';

describe('百度热搜解析', () => {
  it('解析 cards[0].content 的词条、链接与角标', () => {
    const items = parseBaiduHotBoard({
      data: {
        cards: [
          {
            content: [
              {
                word: '第一条热点',
                url: 'https://www.baidu.com/s?wd=one',
                hotScore: '7809430',
                hotTag: '1',
              },
              {
                word: '第二条热点',
                hotScore: 7600000,
                newHotName: '新',
              },
              {
                word: '',
                query: '',
              },
            ],
          },
        ],
      },
    });
    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      title: '第一条热点',
      url: 'https://www.baidu.com/s?wd=one',
      hot: '7809430',
      badge: '热',
    });
    expect(items[1].url).toBe(
      `https://www.baidu.com/s?wd=${encodeURIComponent('第二条热点')}`,
    );
    expect(items[1].badge).toBe('新');
  });

  it('异常结构返回空数组', () => {
    expect(parseBaiduHotBoard(null)).toEqual([]);
    expect(parseBaiduHotBoard({})).toEqual([]);
    expect(parseBaiduHotBoard({ data: { cards: [] } })).toEqual([]);
    expect(
      parseBaiduHotBoard({ data: { cards: [{ content: 'bad' }] } }),
    ).toEqual([]);
  });
});

describe('微博热搜解析', () => {
  it('解析 data.realtime 的词条、链接与角标', () => {
    const items = parseWeiboHotBoard({
      data: {
        realtime: [
          {
            word: '第一条微博热搜',
            topic_flag: 1,
            num: 1121195,
            label_name: '热',
          },
          { word: '第二条热搜', topic_flag: 0, num: 826330 },
          { word: '', note: '' },
        ],
      },
    });
    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      title: '第一条微博热搜',
      url: `https://s.weibo.com/weibo?q=${encodeURIComponent('#第一条微博热搜#')}`,
      hot: '1121195',
      badge: '热',
    });
    expect(items[1].url).toBe(
      `https://s.weibo.com/weibo?q=${encodeURIComponent('第二条热搜')}`,
    );
    expect(items[1].badge).toBeNull();
  });

  it('异常结构返回空数组', () => {
    expect(parseWeiboHotBoard(null)).toEqual([]);
    expect(parseWeiboHotBoard({})).toEqual([]);
    expect(parseWeiboHotBoard({ data: { realtime: 'bad' } })).toEqual([]);
  });
});
