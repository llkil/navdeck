'use client';

import { Card } from '@astryxdesign/core/Card';
import { VStack } from '@astryxdesign/core/VStack';
import { formatRate } from '@/components/widgets/system-format';
import type { SystemStats, WidgetSize } from '@/types';

interface NetworkSpeedProps {
  stats: SystemStats;
  size?: WidgetSize;
}

function splitRate(rate: string): { value: string; unit: string } {
  const idx = rate.lastIndexOf(' ');
  if (idx <= 0) return { value: rate, unit: '' };
  return { value: rate.slice(0, idx), unit: rate.slice(idx + 1) };
}

/** 网络速率 widget：实时下行 / 上行速率 */
export function NetworkSpeed({ stats, size = 'M' }: NetworkSpeedProps) {
  const compact = size === 'S';
  if (!stats.available) {
    return (
      <Card className="widget-surface" elevation="none" padding={compact ? 3 : 4}>
        <VStack gap={2} className="h-full min-w-0">
          <span className="widget-kicker">网速</span>
          <span className="nas-widget-legend">当前环境不支持读取宿主机指标</span>
        </VStack>
      </Card>
    );
  }
  const rx = splitRate(formatRate(stats.netRxBytesPerSec));
  const tx = splitRate(formatRate(stats.netTxBytesPerSec));
  return (
    <Card className="widget-surface" elevation="none" padding={compact ? 3 : 4}>
      <VStack gap={compact ? 1.5 : 2} className="h-full min-w-0 justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="widget-kicker shrink-0 whitespace-nowrap">网速</span>
          <span className="nas-widget-legend min-w-0 truncate">实时</span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span
            className="nas-widget-hero-total"
            style={{ color: 'var(--color-success)' }}
          >
            ↓
          </span>
          <span
            className="nas-widget-value"
            style={{ fontSize: compact ? 'calc(1.9rem * var(--widget-fit-scale, 1))' : 'calc(2.3rem * var(--widget-fit-scale, 1))' }}
          >
            {rx.value}
          </span>
          <span className="nas-widget-hero-total">{rx.unit}</span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span
            className="nas-widget-hero-total"
            style={{ color: 'var(--color-warning)' }}
          >
            ↑
          </span>
          <span
            className="nas-widget-value"
            style={{ fontSize: compact ? 'calc(1.15rem * var(--widget-fit-scale, 1))' : 'calc(1.4rem * var(--widget-fit-scale, 1))' }}
          >
            {tx.value}
          </span>
          <span className="nas-widget-hero-total">{tx.unit}</span>
        </div>
      </VStack>
    </Card>
  );
}
