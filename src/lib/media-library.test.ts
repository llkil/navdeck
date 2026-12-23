import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchMediaLibrary } from './media-library';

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