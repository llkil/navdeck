'use client';

import { Card } from '@astryxdesign/core/Card';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { ReactNode } from 'react';
import { DotMeter } from '@/components/widgets/DotMeter';
import {
  formatBytes,
  formatRate,
  formatUptime,
  systemTone,
} from '@/components/widgets/system-format';
import type {
  DockerEngineInfo,
  DockerStatusSummary,
  SystemStats,
  WidgetSize,
} from '@/types';

interface NasStatusProps {
  status: DockerStatusSummary;
  engine: DockerEngineInfo;
  available: boolean;
  /** 尺寸档位：S=紧凑 / M=标准 / L=详细（宽卡合并展示系统监控） */
  size?: WidgetSize;
  /** 宿主机实时指标（与系统监控卡合并后共用一份数据） */
  systemStats?: SystemStats;
}

interface NasStatusState {
  running: number;
  total: number;
  stopped: number;
  isOffline: boolean;
  dotColor: string;
  stateLabel: string;
  runRate: number;
}

/** 派生展示状态（纯数据计算，无渲染分支） */
function deriveNasStatusState(
  status: DockerStatusSummary,
  available: boolean,
): NasStatusState {
  const { running, total, stopped } = status;
  const isOffline = !available || total === 0;
  const isPartial = available && stopped > 0;
  return {
    running,
    total,
    stopped,
    isOffline,
    dotColor: isOffline
      ? 'var(--color-secondary)'
      : isPartial
        ? 'var(--color-warning)'
        : 'var(--color-success)',
    stateLabel: isOffline ? '离线' : isPartial ? '部分运行' : '在线',
    runRate: total > 0 ? Math.round((running / total) * 100) : 0,
  };
}

/** Nothing 风格眉标：字标 + 状态点 */
function NasStatusHeader({
  dotColor,
  stateLabel,
}: {
  dotColor: string;
  stateLabel: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="widget-kicker">NAS 状态</span>
      <HStack gap={1.5} align="center">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: dotColor }}
        />
        <Text size="2xs" color="secondary">
          {stateLabel}
        </Text>
      </HStack>
    </div>
  );
}

/** 点阵大数字：S 档 1.9rem，M/L 档 2.6rem */
function NasStatusHero({
  running,
  total,
  compact,
}: {
  running: number;
  total: number;
  compact: boolean;
}) {
  return (
    <div
      className={`flex shrink-0 items-baseline ${compact ? 'gap-1' : 'gap-1.5'}`}
    >
      <span
        className="nas-widget-value"
        style={{ fontSize: compact ? 'calc(1.9rem * var(--widget-fit-scale, 1))' : 'calc(2.6rem * var(--widget-fit-scale, 1))' }}
      >
        {running}
      </span>
      <span className="nas-widget-hero-total">/{total}</span>
    </div>
  );
}

/** Nothing 风格图例：色点 + 标签 + 数值 + 运行率 */
function NasStatusLegend({
  running,
  stopped,
  runRate,
}: {
  running: number;
  stopped: number;
  runRate: number;
}) {
  return (
    <HStack gap={2} align="center" className="min-w-0 flex-wrap">
      <HStack gap={1.5} align="center">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: 'var(--color-success)' }}
        />
        <span className="nas-widget-legend">运行 {running}</span>
      </HStack>
      <HStack gap={1.5} align="center">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{
            backgroundColor:
              stopped > 0 ? 'var(--color-error)' : 'var(--color-border)',
          }}
        />
        <span className="nas-widget-legend">停止 {stopped}</span>
      </HStack>
      <span className="nas-widget-legend" style={{ marginLeft: 'auto' }}>
        {runRate}%
      </span>
    </HStack>
  );
}

/** 窄卡迷你指标：标签 + 百分比 + 细条（无明细行） */
function MiniMeter({ label, percent }: { label: string; percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-1.5">
        <span className="shrink-0 whitespace-nowrap text-[10px] text-secondary">
          {label}
        </span>
        <span className="text-[10px] font-medium tabular-nums text-primary">
          {percent.toFixed(0)}%
        </span>
      </div>
      <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-track">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${clamped}%`, backgroundColor: systemTone(percent) }}
        />
      </div>
    </div>
  );
}

/** 宽卡详细指标：标签 + 百分比 + 条 + 明细行 */
function DetailMeter({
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
        <span className="shrink-0 whitespace-nowrap text-[11px] text-secondary">
          {label}
        </span>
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

function MiniNetwork({ rx, tx }: { rx: number; tx: number }) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-1.5">
        <span className="shrink-0 whitespace-nowrap text-[10px] text-secondary">
          网络
        </span>
        <span className="text-[10px] font-medium tabular-nums text-primary">
          ↓ {formatRate(rx)}
        </span>
      </div>
      <div className="mt-0.5 truncate text-[10px] tabular-nums text-tertiary">
        ↑ {formatRate(tx)}
      </div>
    </div>
  );
}

function DetailNetwork({ rx, tx }: { rx: number; tx: number }) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="shrink-0 whitespace-nowrap text-[11px] text-secondary">
          网络
        </span>
        <span className="text-[11px] font-medium tabular-nums text-primary">
          ↓ {formatRate(rx)}
        </span>
      </div>
      <div className="mt-1 text-[11px] tabular-nums text-tertiary">
        ↑ {formatRate(tx)}
      </div>
    </div>
  );
}

/** 2×2 系统指标网格：窄卡无明细，宽卡带明细 */
function SystemMetricsGrid({
  stats,
  detailed,
}: {
  stats: SystemStats;
  detailed: boolean;
}) {
  if (detailed) {
    return (
      <div className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2">
        <DetailMeter
          label="CPU"
          percent={stats.cpuPercent}
          detail={`${stats.cpuCores} 核 · 负载 ${stats.loadAvg[0].toFixed(2)}`}
        />
        <DetailMeter
          label="内存"
          percent={stats.memPercent}
          detail={`${formatBytes(stats.memUsedBytes)} / ${formatBytes(stats.memTotalBytes)}`}
        />
        <DetailMeter
          label="磁盘"
          percent={stats.diskPercent}
          detail={`${formatBytes(stats.diskUsedBytes)} / ${formatBytes(stats.diskTotalBytes)}`}
        />
        <DetailNetwork
          rx={stats.netRxBytesPerSec}
          tx={stats.netTxBytesPerSec}
        />
      </div>
    );
  }
  return (
    <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-1.5">
      <MiniMeter label="CPU" percent={stats.cpuPercent} />
      <MiniMeter label="内存" percent={stats.memPercent} />
      <MiniMeter label="磁盘" percent={stats.diskPercent} />
      <MiniNetwork rx={stats.netRxBytesPerSec} tx={stats.netTxBytesPerSec} />
    </div>
  );
}

/** Docker 引擎信息行：镜像 / 版本 / 宿主机规格 */
function engineSummary(engine: DockerEngineInfo): string {
  const memGB = Math.round(engine.memTotalBytes / 1024 ** 3);
  return [
    engine.images > 0 ? `镜像 ${engine.images}` : null,
    engine.serverVersion ? `v${engine.serverVersion}` : null,
    engine.cpus > 0 ? `${engine.cpus}C ${memGB}G` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** S 档：字标 + 大数字与迷你运行率条同行（紧凑无空洞） */
function NasStatusCompact({
  header,
  running,
  total,
  stopped,
  runRate,
  systemStats,
}: {
  header: ReactNode;
  running: number;
  total: number;
  stopped: number;
  runRate: number;
  systemStats?: SystemStats;
}) {
  const metricsAvailable = Boolean(systemStats?.available);
  return (
    <Card className="widget-surface" elevation="none" padding={4}>
      <VStack gap={2} className="h-full min-w-0 justify-between">
        {header}
        <HStack gap={2} align="center" className="min-w-0">
          <NasStatusHero running={running} total={total} compact />
          <VStack gap={1} className="min-w-0 flex-1">
            <DotMeter
              percent={runRate}
              color="var(--color-success)"
              rows={1}
              label={`运行率 ${runRate}%`}
            />
            <span
              title={`运行 ${running} · 停止 ${stopped}`}
              className="nas-widget-legend nas-widget-legend-compact"
            >
              运行 {running} · 停止 {stopped}
            </span>
          </VStack>
        </HStack>
        {metricsAvailable && systemStats && (
          <span className="nas-widget-legend truncate">
            CPU {systemStats.cpuPercent.toFixed(0)}% · 内存{' '}
            {systemStats.memPercent.toFixed(0)}%
          </span>
        )}
      </VStack>
    </Card>
  );
}

/** M 档（单列）：NAS 大数字 + 运行率 + 2×2 迷你系统指标 */
function NasStatusStandard({
  header,
  running,
  total,
  stopped,
  runRate,
  systemStats,
}: {
  header: ReactNode;
  running: number;
  total: number;
  stopped: number;
  runRate: number;
  systemStats?: SystemStats;
}) {
  const metricsAvailable = Boolean(systemStats?.available);
  return (
    <Card className="widget-surface" elevation="none" padding={4}>
      <VStack gap={2} className="h-full min-w-0 justify-between">
        {header}
        <NasStatusHero running={running} total={total} compact />
        <VStack gap={2}>
          <DotMeter
            percent={runRate}
            color="var(--color-success)"
            rows={metricsAvailable ? 1 : 2}
            label={`运行率 ${runRate}%`}
          />
          <NasStatusLegend
            running={running}
            stopped={stopped}
            runRate={runRate}
          />
        </VStack>
        {metricsAvailable && systemStats && (
          <SystemMetricsGrid stats={systemStats} detailed={false} />
        )}
      </VStack>
    </Card>
  );
}

/** L 档（宽卡）：左侧 NAS 状态，右侧系统监控（CPU / 内存 / 磁盘 / 网络） */
function NasStatusDetailed({
  header,
  engine,
  running,
  total,
  stopped,
  runRate,
  systemStats,
}: {
  header: ReactNode;
  engine: DockerEngineInfo;
  running: number;
  total: number;
  stopped: number;
  runRate: number;
  systemStats?: SystemStats;
}) {
  const engineLine = engineSummary(engine);
  const metricsAvailable = Boolean(systemStats?.available);
  return (
    <Card className="widget-surface" elevation="none" padding={4}>
      <div className="flex h-full min-w-0 gap-4">
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          {header}
          <NasStatusHero running={running} total={total} compact={false} />
          <VStack gap={2}>
            <DotMeter
              percent={runRate}
              color="var(--color-success)"
              label={`运行率 ${runRate}%`}
            />
            <NasStatusLegend
              running={running}
              stopped={stopped}
              runRate={runRate}
            />
          </VStack>
          {engineLine && <span className="nas-widget-foot">{engineLine}</span>}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 border-l border-border/50 pl-4">
          <div className="flex items-center justify-between gap-2">
            <span className="widget-kicker shrink-0 whitespace-nowrap">
              系统监控
            </span>
            {metricsAvailable && systemStats && (
              <span className="nas-widget-legend min-w-0 truncate">
                {systemStats.cpuCores} 核 · 已运行{' '}
                {formatUptime(systemStats.uptimeSeconds)}
              </span>
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col justify-center">
            {metricsAvailable && systemStats ? (
              <SystemMetricsGrid stats={systemStats} detailed />
            ) : (
              <span className="nas-widget-legend">当前环境不支持读取宿主机指标</span>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

/** Docker 不可用时的降级态：保留系统指标（若可用） */
function NasStatusOffline({
  header,
  size,
  systemStats,
}: {
  header: ReactNode;
  size: WidgetSize;
  systemStats?: SystemStats;
}) {
  const metricsAvailable = Boolean(systemStats?.available);
  return (
    <Card className="widget-surface" elevation="none" padding={4}>
      <VStack gap={2} className="h-full min-w-0 justify-between">
        {header}
        {metricsAvailable && systemStats ? (
          <SystemMetricsGrid stats={systemStats} detailed={size === 'L'} />
        ) : (
          <Text size="sm" color="secondary">
            Docker 不可用
          </Text>
        )}
        {metricsAvailable && (
          <span className="nas-widget-legend">Docker 不可用</span>
        )}
      </VStack>
    </Card>
  );
}

/**
 * NAS 状态 widget（Nothing / KWGT 点阵风格）
 *
 * 与「系统监控」合并后的形态：
 * - S：点阵大数字 运行/总数 + 运行率条，附一行 CPU/内存概览
 * - M（单列）：大数字 + 运行率点阵条 + 图例 + 2×2 迷你指标（CPU/内存/磁盘/网络）
 * - L（两列宽）：左侧 NAS 状态（大数字 / 点阵条 / 图例 / 引擎信息），
 *   右侧系统监控（CPU / 内存 / 磁盘 / 网络 + 核数与运行时长明细）
 */
export function NasStatus({
  status,
  engine,
  available,
  size = 'M',
  systemStats,
}: NasStatusProps) {
  const state = deriveNasStatusState(status, available);
  const header = (
    <NasStatusHeader dotColor={state.dotColor} stateLabel={state.stateLabel} />
  );

  if (state.isOffline) {
    return <NasStatusOffline header={header} size={size} systemStats={systemStats} />;
  }
  if (size === 'S') {
    return (
      <NasStatusCompact
        header={header}
        running={state.running}
        total={state.total}
        stopped={state.stopped}
        runRate={state.runRate}
        systemStats={systemStats}
      />
    );
  }
  if (size === 'M') {
    return (
      <NasStatusStandard
        header={header}
        running={state.running}
        total={state.total}
        stopped={state.stopped}
        runRate={state.runRate}
        systemStats={systemStats}
      />
    );
  }
  return (
    <NasStatusDetailed
      header={header}
      engine={engine}
      running={state.running}
      total={state.total}
      stopped={state.stopped}
      runRate={state.runRate}
      systemStats={systemStats}
    />
  );
}
