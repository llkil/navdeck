'use client';

import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  formatBytes,
  formatRate,
  formatUptime,
  systemTone,
} from '@/components/widgets/system-format';
import type { SystemStats, WidgetSize } from '@/types';

interface SystemMonitorProps {
  stats: SystemStats;
  size?: WidgetSize;
}

function Meter({
  label,
  percent,
  detail,
}: {
  label: string;
  percent: number;
  detail: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="shrink-0 whitespace-nowrap text-[11px] text-secondary">{label}</span>
        <span className="text-[11px] font-medium tabular-nums text-primary">
          {percent.toFixed(1)}%
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-track">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${clamped}%`, backgroundColor: systemTone(percent) }}
        />
      </div>
      <span className="mt-0.5 block truncate text-[10px] text-tertiary">
        {detail}
      </span>
    </div>
  );
}

/** 系统监控 widget：CPU / 内存 / 磁盘 / 网络 / 负载 */
export function SystemMonitor({ stats, size = 'M' }: SystemMonitorProps) {
  const compact = size === 'S';
  const detailed = size === 'L';

  if (!stats.available) {
    return (
      <Card className="widget-surface h-full" elevation="none" padding={compact ? 3 : 4}>
        <VStack gap={2} className="h-full min-w-0">
          <span className="widget-kicker">系统监控</span>
          <Text size="sm" color="secondary">
            当前环境不支持读取宿主机指标
          </Text>
        </VStack>
      </Card>
    );
  }

  return (
    <Card className="widget-surface h-full" elevation="none" padding={compact ? 3 : 4}>
      <VStack gap={compact ? 1 : 2} className="h-full min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="widget-kicker shrink-0 whitespace-nowrap">系统监控</span>
          <span className="nas-widget-legend min-w-0 truncate">
            {stats.cpuCores} 核 · 已运行 {formatUptime(stats.uptimeSeconds)}
          </span>
        </div>

        {compact ? (
          <div className="flex items-baseline gap-2">
            <span className="nas-widget-value" style={{ fontSize: 'calc(1.9rem * var(--widget-fit-scale, 1))' }}>
              {stats.cpuPercent.toFixed(0)}%
            </span>
            <span className="nas-widget-hero-total">
              CPU · 内存 {stats.memPercent.toFixed(0)}%
            </span>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              <Meter
                label="CPU"
                percent={stats.cpuPercent}
                detail={`${stats.cpuCores} 核 · 负载 ${stats.loadAvg[0].toFixed(2)}`}
              />
              <Meter
                label="内存"
                percent={stats.memPercent}
                detail={`${formatBytes(stats.memUsedBytes)} / ${formatBytes(stats.memTotalBytes)}`}
              />
              <Meter
                label="磁盘"
                percent={stats.diskPercent}
                detail={`${formatBytes(stats.diskUsedBytes)} / ${formatBytes(stats.diskTotalBytes)}`}
              />
              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="shrink-0 whitespace-nowrap text-[11px] text-secondary">网络</span>
                  <span className="text-[11px] font-medium tabular-nums text-primary">
                    ↓ {formatRate(stats.netRxBytesPerSec)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1">
                  <span className="text-[10px] tabular-nums text-tertiary">
                    ↑ {formatRate(stats.netTxBytesPerSec)}
                  </span>
                </div>
                {detailed && (
                  <span className="mt-0.5 block truncate text-[10px] text-tertiary">
                    负载 {stats.loadAvg.map((n) => n.toFixed(2)).join(' / ')}
                  </span>
                )}
              </div>
            </div>
            {detailed && (
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/50 pt-1.5 text-[10px] text-tertiary">
                <span className="truncate">{stats.hostname}</span>
                <span className="truncate">{stats.platform}</span>
              </div>
            )}
          </div>
        )}
      </VStack>
    </Card>
  );
}
