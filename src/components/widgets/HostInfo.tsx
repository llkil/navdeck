'use client';

import { Card } from '@astryxdesign/core/Card';
import { VStack } from '@astryxdesign/core/VStack';
import { formatUptime } from '@/components/widgets/system-format';
import type { SystemStats, WidgetSize } from '@/types';

interface HostInfoProps {
  stats: SystemStats;
  size?: WidgetSize;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-2">
      <span className="shrink-0 whitespace-nowrap text-[11px] text-secondary">
        {label}
      </span>
      <span className="min-w-0 truncate text-[11px] font-medium tabular-nums text-primary">
        {value}
      </span>
    </div>
  );
}

/** 主机信息 widget：主机名 / 系统平台 / 运行时长 / 核心数 / 负载 */
export function HostInfo({ stats, size = 'M' }: HostInfoProps) {
  const compact = size === 'S';
  if (!stats.available) {
    return (
      <Card className="widget-surface" elevation="none" padding={compact ? 3 : 4}>
        <VStack gap={2} className="h-full min-w-0">
          <span className="widget-kicker">主机信息</span>
          <span className="nas-widget-legend">当前环境不支持读取宿主机指标</span>
        </VStack>
      </Card>
    );
  }
  return (
    <Card className="widget-surface" elevation="none" padding={compact ? 3 : 4}>
      <VStack gap={compact ? 1.5 : 2} className="h-full min-w-0 justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="widget-kicker shrink-0 whitespace-nowrap">
            主机信息
          </span>
          <span className="nas-widget-legend min-w-0 truncate">
            {stats.cpuCores} 核
          </span>
        </div>
        <span
          className="truncate font-semibold text-primary"
          style={{ fontSize: compact ? 'calc(1.05rem * var(--widget-fit-scale, 1))' : 'calc(1.3rem * var(--widget-fit-scale, 1))' }}
          title={stats.hostname}
        >
          {stats.hostname || '未知主机'}
        </span>
        <VStack gap={compact ? 1 : 1.5}>
          <InfoRow label="运行" value={formatUptime(stats.uptimeSeconds)} />
          <InfoRow label="平台" value={stats.platform || '—'} />
          {!compact && (
            <InfoRow
              label="负载"
              value={stats.loadAvg.map((n) => n.toFixed(2)).join(' / ')}
            />
          )}
        </VStack>
      </VStack>
    </Card>
  );
}
