'use client';

import { Card } from '@astryxdesign/core/Card';
import { VStack } from '@astryxdesign/core/VStack';
import { DotMeter } from '@/components/widgets/DotMeter';
import { formatBytes, systemTone } from '@/components/widgets/system-format';
import type { SystemStats, WidgetSize } from '@/types';

interface DiskUsageProps {
  stats: SystemStats;
  size?: WidgetSize;
}

/** 存储空间 widget：磁盘占用百分比 + 点阵条 + 已用 / 总容量 */
export function DiskUsage({ stats, size = 'M' }: DiskUsageProps) {
  const compact = size === 'S';
  if (!stats.available) {
    return (
      <Card className="widget-surface" elevation="none" padding={compact ? 3 : 4}>
        <VStack gap={2} className="h-full min-w-0">
          <span className="widget-kicker">存储空间</span>
          <span className="nas-widget-legend">当前环境不支持读取宿主机指标</span>
        </VStack>
      </Card>
    );
  }
  const percent = Math.max(0, Math.min(100, stats.diskPercent));
  const color = systemTone(percent);
  return (
    <Card className="widget-surface" elevation="none" padding={compact ? 3 : 4}>
      <VStack gap={compact ? 1.5 : 2} className="h-full min-w-0 justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="widget-kicker shrink-0 whitespace-nowrap">
            存储空间
          </span>
          <span className="nas-widget-legend min-w-0 truncate">磁盘</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span
            className="nas-widget-value"
            style={{
              fontSize: compact ? 'calc(1.9rem * var(--widget-fit-scale, 1))' : 'calc(2.4rem * var(--widget-fit-scale, 1))',
              color,
            }}
          >
            {percent >= 10 ? percent.toFixed(0) : percent.toFixed(1)}
          </span>
          <span className="nas-widget-hero-total">%</span>
        </div>
        <VStack gap={1.5}>
          <DotMeter
            percent={percent}
            color={color}
            rows={compact ? 1 : 2}
            label={`磁盘占用 ${percent.toFixed(0)}%`}
          />
          <span className="nas-widget-legend truncate">
            已用 {formatBytes(stats.diskUsedBytes)} / {formatBytes(stats.diskTotalBytes)}
          </span>
        </VStack>
      </VStack>
    </Card>
  );
}
