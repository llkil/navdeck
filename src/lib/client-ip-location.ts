export interface ClientIpLocation {
  city: string;
  latitude?: number;
  longitude?: number;
  provider: 'zxinc' | 'ipwho';
}

const CLIENT_IP_TTL_MS = 10 * 60 * 1000;
let locationCache: { data: ClientIpLocation | null; expiresAt: number } = {
  data: null,
  expiresAt: 0,
};
let inflight: Promise<ClientIpLocation | null> | null = null;

function normalizeCity(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/(市|地区|盟)$/u, '');
}

/**
 * 在浏览器端识别「当前访问者」的出口 IP 归属地。
 *
 * 服务端（NAS）可能走代理/旁路由，出口 IP 和用户电脑不一致；
 * 浏览器直接请求支持 CORS 的 IP 库，拿到的才是用户当前网络的 IP。
 * 国内 IP 用 zxinc（可到地级市，如 东营）；海外或失败回退 ipwho.is 的经纬度。
 */
export async function detectClientIpLocation(): Promise<ClientIpLocation | null> {
  if (locationCache.expiresAt > Date.now()) {
    return locationCache.data;
  }
  if (inflight) return inflight;

  inflight = (async () => {
    let result: ClientIpLocation | null = null;

    // 1) zxinc：国内 IP 库，支持 CORS，country 形如「中国–山东–东营」
    try {
      const res = await fetch('https://ip.zxinc.org/api.php?type=json', {
        signal: AbortSignal.timeout(4000),
        cache: 'no-store',
      });
      if (res.ok) {
        const json = (await res.json()) as {
          code?: number;
          data?: { country?: string; location?: string };
        };
        const raw = (json.data?.location || json.data?.country || '')
          .replace(/\s+\S+$/u, '')
          .trim();
        const parts = raw.split(/[–—-]/u).map(normalizeCity).filter(Boolean);
        if (json.code === 0 && parts[0] === '中国') {
          const city =
            parts.length >= 3
              ? parts[parts.length - 1]
              : parts.length === 2
                ? parts[1]
                : '';
          if (city) {
            result = { city, provider: 'zxinc' };
          }
        }
      }
    } catch {}

    // 2) ipwho.is：海外 IP 或 zxinc 不可用时回退，自带经纬度
    if (!result) {
      try {
        const res = await fetch('https://ipwho.is/', {
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        });
        if (res.ok) {
          const json = (await res.json()) as {
            success?: boolean;
            city?: string;
            latitude?: number;
            longitude?: number;
          };
          if (json.success !== false && json.city) {
            result = {
              city: json.city,
              latitude:
                typeof json.latitude === 'number' ? json.latitude : undefined,
              longitude:
                typeof json.longitude === 'number' ? json.longitude : undefined,
              provider: 'ipwho',
            };
          }
        }
      } catch {}
    }

    locationCache = {
      data: result,
      expiresAt: result
        ? Date.now() + CLIENT_IP_TTL_MS
        : Date.now() + 60 * 1000,
    };
    return result;
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}
