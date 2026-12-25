/**
 * IP 归属识别（客户端可用，无 Node 依赖）
 *
 * 把日志里的 IP 分成四类：
 * - 内网：RFC1918 私有地址、回环、链路本地等
 * - VPN 网段：默认 100.64.0.0/10（CGNAT / Tailscale 等）与 10.8.0.0/24、10.6.0.0/24（OpenVPN 常见段），
 *   可在挂件设置里追加自定义网段
 * - 外网：公网 IPv4 / IPv6，再用国内 IP 库（ip.zxinc.org，中文省市区）查归属地，
 *   失败时回退 ipwho.is；彻底失败则只显示「外网」
 * - 无效：无法解析的地址
 */

export type IpKind = 'private' | 'vpn' | 'public' | 'invalid';

export interface IpClassification {
  kind: IpKind;
  /** 未查到归属地时的兜底文案：内网 / VPN 网段 / 外网 / 未知 */
  label: string;
  normalized: string;
}

export interface ParsedV4Cidr {
  base: number;
  mask: number;
}

/** 常见 VPN / 组网网段（100.64/10 为 CGNAT，Tailscale 等组网常用） */
export const DEFAULT_VPN_CIDRS = [
  '100.64.0.0/10',
  '10.8.0.0/24',
  '10.6.0.0/24',
] as const;

const PRIVATE_V4_CIDRS = [
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',
  '127.0.0.0/8',
  '169.254.0.0/16',
  '0.0.0.0/8',
  '224.0.0.0/4',
  '240.0.0.0/4',
];

/** 去掉 IPv6 方括号与 IPv4 映射前缀 */
export function normalizeIp(raw: string): string {
  let ip = raw.trim();
  if (ip.startsWith('[') && ip.endsWith(']')) ip = ip.slice(1, -1);
  const lower = ip.toLowerCase();
  if (lower.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (ipv4ToInt(mapped) !== null) return mapped;
  }
  return ip;
}

export function ipv4ToInt(value: string): number | null {
  const parts = value.trim().split('.');
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    result = ((result << 8) | n) >>> 0;
  }
  return result >>> 0;
}

export function parseV4Cidr(cidr: string): ParsedV4Cidr | null {
  const parts = cidr.trim().split('/');
  if (parts.length !== 2) return null;
  const [ipPart, prefixPart] = parts;
  if (!/^\d{1,2}$/.test(prefixPart)) return null;
  const prefix = Number(prefixPart);
  if (prefix < 0 || prefix > 32) return null;
  const ipInt = ipv4ToInt(ipPart);
  if (ipInt === null) return null;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return { base: (ipInt & mask) >>> 0, mask };
}

function containsV4(ipInt: number, cidr: ParsedV4Cidr): boolean {
  return (ipInt & cidr.mask) >>> 0 === cidr.base;
}

const PRIVATE_PARSED = PRIVATE_V4_CIDRS.map(
  (cidr) => parseV4Cidr(cidr) as ParsedV4Cidr,
);
const DEFAULT_VPN_PARSED = DEFAULT_VPN_CIDRS.map(
  (cidr) => parseV4Cidr(cidr) as ParsedV4Cidr,
);

/**
 * 解析 VPN 网段配置：默认网段 + 用户追加网段（逗号 / 空格 / 分号分隔），非法项忽略
 */
export function parseVpnCidrs(raw?: string | null): ParsedV4Cidr[] {
  const tokens = (raw ?? '')
    .split(/[\s,，;；]+/u)
    .map((token) => token.trim())
    .filter(Boolean);
  const result = [...DEFAULT_VPN_PARSED];
  for (const token of tokens) {
    const parsed = parseV4Cidr(token);
    if (!parsed) continue;
    if (
      result.some(
        (item) => item.base === parsed.base && item.mask === parsed.mask,
      )
    ) {
      continue;
    }
    result.push(parsed);
  }
  return result;
}

export function classifyIp(
  raw: string,
  vpnCidrs?: string | null | ParsedV4Cidr[],
): IpClassification {
  const normalized = normalizeIp(raw);
  if (!normalized) {
    return { kind: 'invalid', label: '未知', normalized };
  }
  const v4 = ipv4ToInt(normalized);
  if (v4 !== null) {
    const vpn = Array.isArray(vpnCidrs) ? vpnCidrs : parseVpnCidrs(vpnCidrs);
    if (vpn.some((cidr) => containsV4(v4, cidr))) {
      return { kind: 'vpn', label: 'VPN 网段', normalized };
    }
    if (PRIVATE_PARSED.some((cidr) => containsV4(v4, cidr))) {
      return { kind: 'private', label: '内网', normalized };
    }
    return { kind: 'public', label: '外网', normalized };
  }
  // 基础 IPv6 判定
  const lower = normalized.toLowerCase();
  if (
    normalized.includes(':') &&
    (lower === '::1' ||
      lower === '::' ||
      /^f[cd]/u.test(lower) ||
      /^fe[89ab]/u.test(lower))
  ) {
    return { kind: 'private', label: '内网', normalized };
  }
  if (normalized.includes(':')) {
    return { kind: 'public', label: '外网', normalized };
  }
  return { kind: 'invalid', label: '未知', normalized };
}

/**
 * 解析 ip.zxinc.org 返回的中文归属地：
 * - 国内：`中国–山东–东营` → `山东·东营`（只保留省 + 市）
 * - 国外：`美国–加利福尼亚州–圣克拉拉` → `美国·加利福尼亚州`（国家 + 一级地区）
 */
export function parseZxincLocation(
  country?: string | null,
  location?: string | null,
): string | null {
  const raw = (country || location || '').replace(/\s+/gu, ' ').trim();
  if (!raw) return null;
  // 去掉后半段的运营商 / 机构说明（以空格分隔）
  const place = raw.split(' ')[0] ?? '';
  const parts = place
    .split(/[–—-]/u)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  const nation = parts[0];
  if (nation === '未知' || nation === '局域网' || nation === '本机地址') {
    return null;
  }
  if (nation === '中国') {
    const region = parts.slice(1, 3).join('·');
    return region || '中国';
  }
  return parts.slice(0, 2).join('·');
}

const GEO_TTL_MS = 24 * 60 * 60 * 1000;
const STORAGE_KEY = 'navdeck:ip-geo-cache';
const MAX_CACHE_ENTRIES = 300;

interface GeoCacheEntry {
  label: string;
  expiresAt: number;
}

const geoState = globalThis as typeof globalThis & {
  __navdeckIpGeoCache?: Map<string, GeoCacheEntry>;
  __navdeckIpGeoCached?: boolean;
  __navdeckIpGeoInflight?: Map<string, Promise<string | null>>;
};
const geoCache =
  geoState.__navdeckIpGeoCache ?? new Map<string, GeoCacheEntry>();
geoState.__navdeckIpGeoCache = geoCache;
const inflight =
  geoState.__navdeckIpGeoInflight ?? new Map<string, Promise<string | null>>();
geoState.__navdeckIpGeoInflight = inflight;

function hydrateCache(): void {
  if (geoState.__navdeckIpGeoCached) return;
  geoState.__navdeckIpGeoCached = true;
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, GeoCacheEntry>;
    const now = Date.now();
    for (const [ip, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry.label === 'string' &&
        typeof entry.expiresAt === 'number' &&
        entry.expiresAt > now
      ) {
        geoCache.set(ip, entry);
      }
    }
  } catch {
    // 本地缓存损坏时忽略
  }
}

function persistCache(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const now = Date.now();
    const entries = [...geoCache.entries()]
      .filter(([, entry]) => entry.expiresAt > now)
      .sort((a, b) => b[1].expiresAt - a[1].expiresAt)
      .slice(0, MAX_CACHE_ENTRIES);
    const obj: Record<string, GeoCacheEntry> = {};
    for (const [ip, entry] of entries) obj[ip] = entry;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // 存储不可用（隐私模式 / 配额满）时忽略
  }
}

export function getCachedIpRegion(ip: string): string | null {
  hydrateCache();
  const normalized = normalizeIp(ip);
  const entry = geoCache.get(normalized);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    geoCache.delete(normalized);
    return null;
  }
  return entry.label;
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs: number,
): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** 查询公网 IP 的归属地（优先中文库 zxinc，失败回退 ipwho） */
export async function fetchPublicIpRegion(ip: string): Promise<string | null> {
  const normalized = normalizeIp(ip);
  // 1) zxinc：中文省市区，结果形如「中国–山东–东营 电信」
  const zxinc = await fetchJsonWithTimeout(
    `https://ip.zxinc.org/api.php?ip=${encodeURIComponent(normalized)}&type=json`,
    5000,
  );
  if (zxinc && zxinc.code === 0) {
    const data = zxinc.data as
      | { country?: string; location?: string }
      | undefined;
    const label = parseZxincLocation(data?.country, data?.location);
    if (label) return label;
  }
  // 2) ipwho.is：海外 IP / 中文库不可用时回退
  const ipwho = await fetchJsonWithTimeout(
    `https://ipwho.is/${encodeURIComponent(normalized)}?fields=success,country,region,city`,
    5000,
  );
  if (ipwho && ipwho.success !== false) {
    const country = typeof ipwho.country === 'string' ? ipwho.country : '';
    const region = typeof ipwho.region === 'string' ? ipwho.region : '';
    const label = [country, region].filter(Boolean).join('·');
    if (label) return label;
  }
  return null;
}

/** 带内存 + localStorage 缓存的归属地查询（同一 IP 并发只发一次请求） */
export async function resolvePublicIpRegion(
  ip: string,
): Promise<string | null> {
  const normalized = normalizeIp(ip);
  const cached = getCachedIpRegion(normalized);
  if (cached) return cached;
  const pending = inflight.get(normalized);
  if (pending) return pending;
  const task = fetchPublicIpRegion(normalized)
    .then((label) => {
      if (label) {
        geoCache.set(normalized, {
          label,
          expiresAt: Date.now() + GEO_TTL_MS,
        });
        persistCache();
      }
      return label;
    })
    .finally(() => {
      inflight.delete(normalized);
    });
  inflight.set(normalized, task);
  return task;
}
