'use client';

import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { DockerStats, WidgetSize } from '@/types';

interface DockerContainersProps {
  stats: DockerStats;
  size?: WidgetSize;
}

function stateLabel(state: string): string {
  if (state === 'running') return '运行';
  if (state === 'paused') return '暂停';
  if (state === 'restarting') return '重启';
  if (state === 'exited') return '停止';
  return state || '未知';
}

function stateColor(state: string): string {
  if (state === 'running') return 'var(--color-success)';
  if (state === 'paused' || state === 'restarting') return 'var(--color-warning)';
  return 'var(--color-error)';
}

/** Docker 容器列表 widget：逐个展示容器运行状态 */
export function DockerContainers({ stats, size = 'M' }: DockerContainersProps) {
  const { available, status } = stats;
  const containers = status.containers ?? [];
  const compact = size === 'S';
  const maxItems = size === 'S' ? 0 : size === 'L' ? 8 : 4;
  const visible = containers.slice(0, maxItems);

  return (
    <Card className="widget-surface h-full" elevation="none" padding={compact ? 3 : 4}>
      <VStack gap={compact ? 1.5 : 2} className="h-full min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="widget-kicker">Docker 容器</span>
          {available && (
            <span className="nas-widget-legend whitespace-nowrap">
              {status.running}/{status.total} 运行
            </span>
          )}
        </div>

        {!available ? (
          <Text size="sm" color="secondary">
            Docker 不可用
          </Text>
        ) : containers.length === 0 ? (
          <Text size="sm" color="secondary">
            暂无容器
          </Text>
        ) : compact ? (
          <div className="flex items-baseline gap-1.5">
            <span className="nas-widget-value" style={{ fontSize: '1.9rem' }}>
              {status.running}
            </span>
            <span className="nas-widget-hero-total">/{status.total}</span>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
            {visible.map((c) => (
              <div
                key={c.id}
                className="flex min-w-0 items-center justify-between gap-2"
                title={c.status}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="inline-block h-1.5 w-1.5 flex-none rounded-full"
                    style={{ backgroundColor: stateColor(c.state) }}
                  />
                  <span className="truncate text-xs text-primary">{c.name}</span>
                </div>
                <span className="shrink-0 text-[11px] text-tertiary">
                  {stateLabel(c.state)}
                </span>
              </div>
            ))}
            {containers.length > visible.length && (
              <span className="nas-widget-legend">
                另有 {containers.length - visible.length} 个容器
              </span>
            )}
          </div>
        )}
      </VStack>
    </Card>
  );
}