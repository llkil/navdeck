import { Globe, type LucideIcon, Server, Wand2 } from 'lucide-react';
import type { NetworkMode } from '@/types';

/**
 * 网络模式元数据（单一来源）
 *
 * 右上角工具栏切换按钮与设置页网络模式选择共用，
 * 避免图标 / 文案在两处各自维护产生漂移。
 */
export const NETWORK_MODE_ORDER: NetworkMode[] = [
  'auto',
  'internal',
  'external',
];

export const NETWORK_MODE_META: Record<
  NetworkMode,
  { label: string; description: string; Icon: LucideIcon }
> = {
  auto: {
    label: '自动',
    description: '按可达性探测',
    Icon: Wand2,
  },
  internal: {
    label: '内网',
    description: '始终使用内网 URL',
    Icon: Server,
  },
  external: {
    label: '外网',
    description: '始终使用外网 URL',
    Icon: Globe,
  },
};

/** 网络模式变更事件名（FloatingToolbar ↔ NetworkForm ↔ useCardStatuses） */
export const NETWORK_MODE_CHANGE_EVENT = 'network-mode-change';

/**
 * 判断访问 NavDeck 时使用的 hostname 是否属于局域网。
 *
 * 自动模式据此决定卡片默认走内网还是外网 URL：
 * 用局域网 IP / localhost / .local 打开面板时走内网，否则走外网。
 * 这样在 NAS 局域网里打开不需要手动切换模式，出门用域名访问也不会失效。
 */
export function isPrivateHostname(hostname: string): boolean {
  const host = hostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host === '::1') return true;
  if (host.endsWith('.local') || host.endsWith('.lan')) return true;
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4) return false;
  const octets = ipv4.slice(1, 5).map(Number);
  if (octets.some((n) => n > 255)) return false;
  const [a, b] = octets;
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}

/** 解析「自动」网络模式：内网访问走内网，其余走外网 */
export function resolveAutoNetworkMode(
  hostname?: string | null,
): 'internal' | 'external' {
  return hostname && isPrivateHostname(hostname) ? 'internal' : 'external';
}
