'use client';

import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { Play, RotateCw, Square } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '@/lib/request/ApiError';
import type { DockerStats, WidgetSize } from '@/types';

type DockerAction = 'start' | 'stop' | 'restart';

interface DockerContainersProps {
  stats: DockerStats;
  size?: WidgetSize;
  onAction?: (containerId: string, action: DockerAction) => Promise<void>;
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

/** Docker 容器列表 widget：逐个展示状态，支持启动 / 停止 / 重启 */
export function DockerContainers({
  stats,
  size = 'M',
  onAction,
}: DockerContainersProps) {
  const { available, status } = stats;
  const containers = status.containers ?? [];
  const compact = size === 'S';
  const maxItems = size === 'S' ? 0 : size === 'L' ? 8 : 4;
  const visible = containers.slice(0, maxItems);
  const showToast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleAction = async (id: string, action: DockerAction, name: string) => {
    if (!onAction || busyId) return;
    setBusyId(id);
    try {
      await onAction(id, action);
      const verb =
        action === 'start' ? '已启动' : action === 'stop' ? '已停止' : '已重启';
      showToast({ body: `${name} ${verb}`, type: 'info' });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? ((err.data as { error?: string } | undefined)?.error ?? '操作失败')
          : '操作失败';
      showToast({ body: message, type: 'error' });
    } finally {
      setBusyId(null);
    }
  };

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
            {visible.map((c) => {
              const running = c.state === 'running';
              const busy = busyId === c.id;
              return (
                <div
                  key={c.id}
                  className="group flex min-w-0 items-center justify-between gap-2"
                  title={c.status}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="inline-block h-1.5 w-1.5 flex-none rounded-full"
                      style={{ backgroundColor: stateColor(c.state) }}
                    />
                    <span className="truncate text-xs text-primary">{c.name}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {onAction && (
                      <div className="flex items-center gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
                        {running ? (
                          <>
                            <button
                              type="button"
                              aria-label={`重启 ${c.name}`}
                              title="重启"
                              disabled={busyId !== null}
                              onClick={() =>
                                void handleAction(c.id, 'restart', c.name)
                              }
                              className="widget-no-drag inline-flex h-5 w-5 items-center justify-center rounded-md text-secondary transition-colors hover:bg-overlay-hover hover:text-primary disabled:opacity-40"
                            >
                              <RotateCw
                                size={11}
                                className={busy ? 'animate-spin' : ''}
                              />
                            </button>
                            <button
                              type="button"
                              aria-label={`停止 ${c.name}`}
                              title="停止"
                              disabled={busyId !== null}
                              onClick={() =>
                                void handleAction(c.id, 'stop', c.name)
                              }
                              className="widget-no-drag inline-flex h-5 w-5 items-center justify-center rounded-md text-secondary transition-colors hover:bg-error/10 hover:text-error disabled:opacity-40"
                            >
                              <Square size={10} />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={`启动 ${c.name}`}
                            title="启动"
                            disabled={busyId !== null}
                            onClick={() =>
                              void handleAction(c.id, 'start', c.name)
                            }
                            className="widget-no-drag inline-flex h-5 w-5 items-center justify-center rounded-md text-secondary transition-colors hover:bg-success/10 hover:text-success disabled:opacity-40"
                          >
                            <Play size={11} className={busy ? 'animate-pulse' : ''} />
                          </button>
                        )}
                      </div>
                    )}
                    <span className="text-[11px] text-tertiary">
                      {stateLabel(c.state)}
                    </span>
                  </div>
                </div>
              );
            })}
            {containers.length > visible.length && (
              <span className="nas-widget-legend">
                另有 {containers.length - visible.length} 个容器
              </span>
            )}
            {onAction && (
              <span className="mt-auto text-[10px] text-tertiary/80">
                悬停容器可启动 / 停止 / 重启
              </span>
            )}
          </div>
        )}
      </VStack>
    </Card>
  );
}