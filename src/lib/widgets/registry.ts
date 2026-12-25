/**
 * Widget 注册表（唯一事实来源）
 *
 * 加新 widget 只需两步：
 * 1. 在 WIDGET_REGISTRY 加一条元数据（key 自动并入 WidgetKey 联合类型）
 * 2. 新建组件并在 src/components/widgets/registry.tsx 注册 render
 *
 * 以下均由此派生，不再各处手写：
 * - WidgetKey / DateItemWidgetKey 类型（src/types 重导出）
 * - validation.ts 的 widgetKey 校验 enum 与日期类判定
 * - /api/widgets/library 的 widget 库元信息
 */
export interface WidgetRegistryEntry {
  label: string;
  description: string;
  /** 该 widget 是否持有日期项（countdown / countup 类） */
  hasDateItems?: true;
  /** 支持的尺寸，未指定时默认全支持 ['S', 'M', 'L'] */
  supportedSizes?: readonly ('S' | 'M' | 'L')[];
}

export const WIDGET_REGISTRY = {
  'nas-status': {
    label: 'NAS 状态',
    description: 'Docker 容器运行状态 + 系统监控（CPU / 内存 / 磁盘 / 网络）',
  },
  'resource-gauge': {
    label: '资源水位',
    description: 'CPU / 内存 / 磁盘 IO 实时水位',
  },
  'docker-containers': {
    label: 'Docker 容器',
    description: '逐个查看容器运行状态与重启/停止情况',
  },
  qbittorrent: {
    label: 'qBittorrent',
    description: '下载/上传速度与做种统计',
  },
  countdown: {
    label: '倒数日',
    description: '距离未来的重要日子还有多少天',
    hasDateItems: true,
  },
  countup: {
    label: '正数日',
    description: '过去的重要日子已经过去多少天',
    hasDateItems: true,
  },
  'port-helper': {
    label: '端口助手',
    description: '查看端口占用与推荐空闲端口',
    supportedSizes: ['S', 'M'],
  },
  weather: {
    label: '天气',
    description: '默认按当前 IP 自动定位城市，也可自定义地点与切换城市',
  },
  rss: {
    label: 'RSS 信息流',
    description: '订阅 RSS / Atom，在首页直接浏览最新更新',
  },
  clock: {
    label: '时钟',
    description: '实时时钟与日期、星期，每秒刷新',
  },
  calendar: {
    label: '日历',
    description: '月历视图，高亮今天并支持切换月份',
  },
  'media-library': {
    label: '媒体库',
    description:
      '统计 Jellyfin / Emby / MovieClaw 等媒体服务器的影片、剧集与集数',
  },
  'lucky-waf': {
    label: 'Lucky WAF',
    description: '查看 Lucky Coraza WAF 拦截的攻击记录与后台登录日志',
  },
  'system-monitor': {
    label: '系统监控',
    description: '宿主机 CPU / 内存 / 磁盘 / 网络与负载实时监控',
  },
  'disk-usage': {
    label: '存储空间',
    description: '磁盘占用百分比、已用与总容量一目了然',
  },
  'memory-usage': {
    label: '内存占用',
    description: '宿主机内存使用百分比、已用 / 总量 / 可用',
  },
  'network-speed': {
    label: '网速',
    description: '实时下行与上行网络速率',
  },
  'host-info': {
    label: '主机信息',
    description: '主机名、系统平台、运行时长、核心数与负载',
  },
  todo: {
    label: '待办便签',
    description: '在首页记录待办清单，支持勾选完成与删除',
  },
} satisfies Record<string, WidgetRegistryEntry>;

export type WidgetKey = keyof typeof WIDGET_REGISTRY;

/** 全部 widget key（元组形式，供 z.enum 直接使用） */
export const WIDGET_KEYS = Object.keys(WIDGET_REGISTRY) as [
  WidgetKey,
  ...WidgetKey[],
];

/** 拥有日期项能力的 widget key（类型级从 hasDateItems 过滤） */
export type DateItemWidgetKey = {
  [K in WidgetKey]: (typeof WIDGET_REGISTRY)[K] extends { hasDateItems: true }
    ? K
    : never;
}[WidgetKey];

/** 日期项能力 widget key 列表（运行时判定用） */
export const DATE_ITEM_WIDGET_KEYS = (
  Object.keys(WIDGET_REGISTRY) as WidgetKey[]
).filter((k) => 'hasDateItems' in WIDGET_REGISTRY[k]) as DateItemWidgetKey[];

/** 获取某 widget 允许的尺寸列表（未配置时默认全支持 S / M / L） */
export function getWidgetSupportedSizes(
  key: WidgetKey,
): readonly ('S' | 'M' | 'L')[] {
  const entry = WIDGET_REGISTRY[key] as WidgetRegistryEntry;
  return entry.supportedSizes ?? (['S', 'M', 'L'] as const);
}
