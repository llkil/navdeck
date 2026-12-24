import { afterEach, describe, expect, it, vi } from 'vitest';
import { authenticateMediaServer, fetchMediaLibrary } from './media-library';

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
