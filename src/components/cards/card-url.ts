import { resolveAutoNetworkMode } from '@/lib/network-mode';
import type { Card as CardType, NetworkMode } from '@/types';

/**
 * 根据网络模式选择卡片 URL。
 *
 * auto 模式传入当前访问 hostname 时，局域网地址优先走内网 URL；
 * 不传 hostname 时保持历史行为回退到外网 URL（SSR 默认值）。
 */
export function getCardUrl(
  card: CardType,
  mode: NetworkMode,
  hostname?: string | null,
): string {
  const resolved = mode === 'auto' ? resolveAutoNetworkMode(hostname) : mode;
  switch (resolved) {
    case 'internal':
      return card.internalUrl;
    case 'external':
      return card.externalUrl;
    default:
      return card.externalUrl;
  }
}
