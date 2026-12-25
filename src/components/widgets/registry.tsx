/**
 * Widget 渲染注册表
 *
 * 每种 widget 的内容渲染在此集中注册（与 src/lib/widgets/registry.ts
 * 的元数据注册表配对）。WidgetGrid 不再 switch-case 分发，
 * 加新 widget 时只需在这里加一条 render。
 */
import type { ReactNode } from 'react';
import type { WidgetKey } from '@/lib/widgets/registry';
import type { DockerStats } from '@/services/widgets';
import type {
  QbittorrentStats,
  SystemStats,
  WidgetInstance,
  WidgetSize,
} from '@/types';
import { Calendar } from './Calendar';
import { Clock } from './Clock';
import { Countdown } from './Countdown';
import { Countup } from './Countup';
import { DiskUsage } from './DiskUsage';
import { DockerContainers } from './DockerContainers';
import { HostInfo } from './HostInfo';
import { LuckyWaf } from './LuckyWaf';
import { MediaLibrary } from './MediaLibrary';
import { MemoryUsage } from './MemoryUsage';
import { NasStatus } from './NasStatus';
import { NetworkSpeed } from './NetworkSpeed';
import { PortHelper } from './PortHelper';
import { Qbittorrent } from './Qbittorrent';
import { ResourceGauge } from './ResourceGauge';
import { RssFeed } from './RssFeed';
import { SystemMonitor } from './SystemMonitor';
import { TodoWidget } from './TodoWidget';
import { Weather } from './Weather';

/** WidgetGrid 注入给 render 的渲染上下文 */
export interface WidgetRenderContext {
  instance: WidgetInstance;
  size: WidgetSize;
  /** 当前卡片在网格中的实际占位（列 / 行），用于按长宽比自适应布局 */
  gridCols: number;
  gridRows: number;
  inEditMode: boolean;
  dockerStats: DockerStats;
  qbStats: QbittorrentStats;
  systemStats: SystemStats;
  onDockerAction?: (
    containerId: string,
    action: 'start' | 'stop' | 'restart',
  ) => Promise<void>;
  onReconfigureQb?: () => void;
}

export const WIDGET_RENDERERS: Record<
  WidgetKey,
  (ctx: WidgetRenderContext) => ReactNode
> = {
  'nas-status': ({ size, dockerStats, systemStats }) => (
    <NasStatus
      status={dockerStats.status}
      engine={dockerStats.engine}
      available={dockerStats.available}
      size={size}
      systemStats={systemStats}
    />
  ),
  'resource-gauge': ({ size, dockerStats }) => (
    <ResourceGauge
      resource={dockerStats.resource}
      available={dockerStats.available}
      size={size}
    />
  ),
  'docker-containers': ({ size, dockerStats, onDockerAction }) => (
    <DockerContainers
      stats={dockerStats}
      size={size}
      onAction={onDockerAction}
    />
  ),
  qbittorrent: ({ size, qbStats, inEditMode, onReconfigureQb }) => (
    <Qbittorrent
      stats={qbStats}
      size={size}
      inEditMode={inEditMode}
      onReconfigure={onReconfigureQb}
    />
  ),
  countdown: ({ instance, size, inEditMode }) => (
    <Countdown instanceId={instance.id} size={size} inEditMode={inEditMode} />
  ),
  countup: ({ instance, size, inEditMode }) => (
    <Countup instanceId={instance.id} size={size} inEditMode={inEditMode} />
  ),
  'port-helper': ({ instance, size, inEditMode }) => (
    <PortHelper instanceId={instance.id} size={size} inEditMode={inEditMode} />
  ),
  weather: ({ instance, size, inEditMode }) => (
    <Weather instanceId={instance.id} size={size} inEditMode={inEditMode} />
  ),
  rss: ({ instance, size, inEditMode }) => (
    <RssFeed instanceId={instance.id} size={size} inEditMode={inEditMode} />
  ),
  clock: ({ size }) => <Clock size={size} />,
  calendar: ({ size }) => <Calendar size={size} />,
  'media-library': ({ instance, size, inEditMode }) => (
    <MediaLibrary
      instanceId={instance.id}
      size={size}
      inEditMode={inEditMode}
    />
  ),
  'lucky-waf': ({ instance, size, inEditMode }) => (
    <LuckyWaf instanceId={instance.id} size={size} inEditMode={inEditMode} />
  ),
  'system-monitor': ({ size, systemStats }) => (
    <SystemMonitor stats={systemStats} size={size} />
  ),
  'disk-usage': ({ size, systemStats }) => (
    <DiskUsage stats={systemStats} size={size} />
  ),
  'memory-usage': ({ size, systemStats }) => (
    <MemoryUsage stats={systemStats} size={size} />
  ),
  'network-speed': ({ size, systemStats, gridCols, gridRows }) => (
    <NetworkSpeed
      stats={systemStats}
      size={size}
      gridCols={gridCols}
      gridRows={gridRows}
    />
  ),
  'host-info': ({ size, systemStats }) => (
    <HostInfo stats={systemStats} size={size} />
  ),
  todo: ({ instance, size }) => (
    <TodoWidget instanceId={instance.id} size={size} />
  ),
};
