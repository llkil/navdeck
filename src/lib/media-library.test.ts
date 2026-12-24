import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  authenticateMediaServer,
  fetchMediaHighlights,
  fetchMediaLibrary,
  MEDIA_SLIDE_INTERVAL_DEFAULT_SEC,
  normalizeMediaSlideIntervalSec,
} from './media-library';

describe('媒体库统计', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('解析 Jellyfin /Items/Counts 返回的数量', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          MovieCount: 128,
          SeriesCount: 24,
          EpisodeCount: 860,
        }),
      })),
    );
    const stats = await fetchMediaLibrary({
      url: 'http://192.168.1.2:8096/',
      apiKey: 'k',
      provider: 'jellyfin',
    });
    expect(stats).toEqual({
      movies: 128,
      series: 24,
      episodes: 860,
      provider: 'jellyfin',
    });
  });

  it('HTTP 错误给出可读提示', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 401 })),
    );
    await expect(
      fetchMediaLibrary({
        url: 'http://192.168.1.2:8096',
        apiKey: 'bad',
      }),
    ).rejects.toThrow('HTTP 401');
  });
});

describe('媒体服务器账号密码登录', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('POST /Users/AuthenticateByName 换取 AccessToken 并带设备身份头', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ AccessToken: 'a'.repeat(32) }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    const token = await authenticateMediaServer(
      'http://192.168.50.129:22150/',
      ' admin ',
      'pw',
    );
    expect(token).toBe('a'.repeat(32));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    expect(String(url)).toBe(
      'http://192.168.50.129:22150/Users/AuthenticateByName',
    );
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toContain('Client="NavDeck"');
    expect(headers.Authorization).toContain('DeviceId="navdeck-media"');
    expect(JSON.parse(String(init.body))).toEqual({
      Username: 'admin',
      Pw: 'pw',
    });
  });

  it('401 提示用户名或密码不正确', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 401 })),
    );
    await expect(
      authenticateMediaServer('http://192.168.50.129:22150', 'admin', 'bad'),
    ).rejects.toThrow('用户名或密码不正确');
  });

  it('缺少 AccessToken 报错', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({}),
      })),
    );
    await expect(
      authenticateMediaServer('http://192.168.50.129:22150', 'admin', 'pw'),
    ).rejects.toThrow('未返回访问令牌');
  });
});

describe('随机摘要与随机推荐', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const sampleItems = [
    {
      Id: 'movie-1',
      Name: ' 指环王 ',
      Type: 'Movie',
      ProductionYear: 2002,
      CommunityRating: 8.43,
      Overview: '  中土世界的冒险  ',
      Genres: ['奇幻', '冒险', '动作', '太长会被截断'],
      ImageTags: { Primary: 'tag-1' },
    },
    {
      Id: 'series-1',
      Name: '地球脉动',
      Type: 'Series',
      ProductionYear: '2006',
      CommunityRating: 0,
      Overview: '   ',
      Genres: [],
    },
    // 缺少 Id 或 Name 的条目应被忽略
    { Id: '', Name: '无 id', Type: 'Movie' },
    { Id: 'dup', Name: '重复' },
    { Id: 'dup', Name: '重复 2' },
  ];

  it('解析随机条目：首条为摘要，其余为推荐，并清洗字段', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ Items: sampleItems }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await fetchMediaHighlights({
      url: 'http://192.168.50.129:22150/',
      apiKey: 'k'.repeat(32),
      provider: 'movieclaw',
    });

    expect(res.spotlight).toEqual({
      id: 'movie-1',
      title: '指环王',
      year: 2002,
      kind: 'movie',
      rating: 8.4,
      overview: '中土世界的冒险',
      genres: ['奇幻', '冒险', '动作'],
      hasPoster: true,
    });
    expect(res.recommendations).toHaveLength(2);
    expect(res.recommendations[0]).toMatchObject({
      id: 'series-1',
      kind: 'series',
      year: 2006,
      rating: null,
      overview: null,
      hasPoster: false,
    });
    expect(res.recommendations[1]).toMatchObject({ id: 'dup', title: '重复' });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    expect(String(url)).toContain('/Items?');
    expect(String(url)).toContain('SortBy=Random');
    expect(String(url)).toContain('IncludeItemTypes=Movie%2CSeries');
    expect(String(url)).toContain('api_key=' + 'k'.repeat(32));
    expect((init.headers as Record<string, string>)['X-Emby-Token']).toBe(
      'k'.repeat(32),
    );
  });

  it('/Items 为空时回退到 /Users/Public → /Users/{id}/Items', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ Items: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [{ Id: 'user-1' }],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ Items: [sampleItems[1]] }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const res = await fetchMediaHighlights({
      url: 'http://192.168.1.2:8096',
      apiKey: 'k',
      provider: 'jellyfin',
    });
    expect(res.spotlight?.title).toBe('地球脉动');
    expect(res.recommendations).toEqual([]);
    const third = fetchMock.mock.calls[2] as unknown as [URL];
    expect(String(third[0])).toContain('/Users/user-1/Items?');
  });

  it('请求全部失败时返回空结果而不抛错', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down');
      }),
    );
    await expect(
      fetchMediaHighlights({
        url: 'http://192.168.1.2:8096',
        apiKey: 'k',
      }),
    ).resolves.toEqual({ spotlight: null, recommendations: [] });
  });
});

describe('媒体库轮播间隔', () => {
  it('接受预设档位', () => {
    for (const sec of [0, 5, 10, 15, 30]) {
      expect(normalizeMediaSlideIntervalSec(sec)).toBe(sec);
    }
  });

  it('缺失或非法值回退默认 10 秒', () => {
    for (const bad of [undefined, null, -1, 7, 60, '10', Number.NaN]) {
      expect(normalizeMediaSlideIntervalSec(bad)).toBe(
        MEDIA_SLIDE_INTERVAL_DEFAULT_SEC,
      );
    }
  });
});
