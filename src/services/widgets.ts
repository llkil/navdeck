import { request } from '@/lib/request/request';
import type {
  AmbientBackground,
  BrandConfig,
  DateItem,
  DockerStats,
  FontFamilyPreference,
  FontSizePreference,
  ManualOccupiedPort,
  QbittorrentConfigView,
  QbittorrentStats,
  WidgetInstance,
  WidgetKey,
  WidgetLibraryItem,
  WidgetSize,
  Workspace,
} from '@/types';

/** 日期项 API 响应体（与 DateItem 等价，但 widgetKey 字段严格限定） */
export type DateItemResponse = DateItem;

// re-export 类型供消费者使用
export type { DockerStats, WidgetInstance, WidgetLibraryItem };

/** 用户首选项（/api/preferences 响应体） */
export interface Preferences {
  /** 数字字体（挂件大数字 / 时钟 / 统计数字） */
  numericFont: import('@/types').NumericFontPreference;
  /** 主题强调色预设 */
  accentTheme: import('@/types').AccentThemePreference;
  networkMode: 'auto' | 'internal' | 'external';
  theme: 'light' | 'dark' | 'system';
  /** 全局字体大小（百分比，默认 100） */
  fontSize: FontSizePreference;
  /** 快捷方式图标大小（像素，默认 80，滑杆无级调节） */
  cardIconSize?: import('@/types').CardIconSizePreference;
  /** 快捷方式名称颜色（auto 自适应背景 / white 白字 / dark 深字） */
  cardLabelTone?: import('@/types').CardLabelTonePreference;
  searchEngine: string;
  /** 当前壁纸 id（null 表示使用默认壁纸） */
  wallpaper: string | null;
  /** 壁纸遮罩强度（百分比，0 为无遮罩） */
  wallpaperScrim: number;
  /** 品牌（标题 + Logo） */
  brand: BrandConfig;
  /** 卡片简洁模式（仅图标，隐藏标题） */
  cardSimpleMode: boolean;
  /** 卡片状态徽章（右上角在线/离线圆点） */
  cardStatusBadge: boolean;
  /** 卡片延迟徽章（右下角探测耗时） */
  cardLatency: boolean;
  /** 全局界面字体风格 */
  fontFamily: FontFamilyPreference;
  /** 动态氛围背景 */
  ambientBackground: AmbientBackground;
  /** 统一图标风格 */
  iconStyle: 'color' | 'mono';
  /** 卡片外观风格（毛玻璃 / 立体 / 扁平） */
  cardStyle: 'glass' | 'elevated' | 'flat';
  /** 首页分类筛选条显示模式 */
  categoryFilterMode: 'auto' | 'always' | 'off';
  /** 分类是否可折叠 */
  categoryCollapsible: boolean;
  /** 是否显示最近打开 / 最常使用快捷条 */
  quickAccessEnabled: boolean;
  /** 自定义 CSS */
  customCss: string;
  /** 多页面工作区 */
  workspaces: Workspace[];
  /** 版本更新检测开关（关闭后不再请求 GitHub Releases） */
  versionCheckEnabled: boolean;
  /** 端口助手地址复制格式（'port' | 'ip-port' | 'url'） */
  portAddressFormat?: 'port' | 'ip-port' | 'url';
  /** 端口助手自定义局域网/反代目标 IP（留空为自动探测） */
  portCustomIp?: string;
  /** 手动标记为占用的端口列表 */
  manualOccupiedPorts?: ManualOccupiedPort[];
}

/**
 * Widget API service（多实例模型）
 *
 * - 实例 CRUD：/api/widgets/instances
 * - 日期项 CRUD：/api/widgets/instances/:id/items（每个实例独立）
 * - Widget 库：/api/widgets/library
 * - Docker 数据：/api/widgets/docker
 */
export const widgetsApi = {
  // ============ 实例 ============

  /** SWR key：所有实例 */
  instancesKey: '/api/widgets/instances' as const,
  listInstances: (_key?: string, opts: { signal?: AbortSignal } = {}) =>
    request<{ items: WidgetInstance[] }>('/api/widgets/instances', {
      signal: opts?.signal,
    }),
  createInstance: (body: {
    widgetKey: WidgetKey;
    size?: WidgetSize;
    order?: number;
    /** 日期类 widget 必填：随实例原子创建的首个日期项 */
    initialItem?: {
      name: string;
      date: string;
      recurUnit?: 'week' | 'month' | 'year' | null;
    };
  }) =>
    request<WidgetInstance>('/api/widgets/instances', {
      method: 'POST',
      body,
    }),
  updateInstance: (
    id: string,
    body: {
      size?: WidgetSize;
      order?: number;
      x?: number;
      y?: number;
      w?: number;
      h?: number;
      fontScale?: number;
    },
  ) =>
    request<WidgetInstance>(`/api/widgets/instances/${id}`, {
      method: 'PATCH',
      body,
    }),
  deleteInstance: (id: string) =>
    request<void>(`/api/widgets/instances/${id}`, {
      method: 'DELETE',
      keepalive: true,
    }),

  // ============ Widget 库 ============

  /** SWR key：widget 库（可添加类型） */
  libraryKey: '/api/widgets/library' as const,
  listLibrary: (_key?: string, opts: { signal?: AbortSignal } = {}) =>
    request<{ items: WidgetLibraryItem[] }>('/api/widgets/library', {
      signal: opts?.signal,
    }),

  // ============ 日期项（按实例 id） ============

  /** SWR key：实例的日期项 */
  dateItemsKey: (instanceId: string) =>
    `/api/widgets/instances/${instanceId}/items` as const,
  listDateItems: (instanceId: string, opts?: { signal?: AbortSignal }) =>
    request<{ items: DateItemResponse[] }>(
      `/api/widgets/instances/${instanceId}/items`,
      { signal: opts?.signal },
    ),
  createDateItem: (
    instanceId: string,
    body: {
      name: string;
      date: string;
      recurUnit?: 'week' | 'month' | 'year' | null;
    },
  ) =>
    request<DateItemResponse>(`/api/widgets/instances/${instanceId}/items`, {
      method: 'POST',
      body,
    }),
  updateDateItem: (
    instanceId: string,
    itemId: string,
    body: Partial<{
      name: string;
      date: string;
      recurUnit: 'week' | 'month' | 'year' | null;
    }>,
  ) =>
    request<DateItemResponse>(
      `/api/widgets/instances/${instanceId}/items/${itemId}`,
      { method: 'PATCH', body },
    ),
  deleteDateItem: (instanceId: string, itemId: string) =>
    request<void>(`/api/widgets/instances/${instanceId}/items/${itemId}`, {
      method: 'DELETE',
    }),

  // ============ Docker 数据 ============

  /** SWR key：Docker 数据 */
  dockerKey: '/api/widgets/docker' as const,
  getDockerStats: (_key?: string, opts: { signal?: AbortSignal } = {}) =>
    request<DockerStats>('/api/widgets/docker', { signal: opts?.signal }),

  /** 控制 Docker 容器（启动 / 停止 / 重启） */
  controlDockerContainer: (
    containerId: string,
    action: 'start' | 'stop' | 'restart',
  ) =>
    request<{ success: boolean; name: string }>('/api/widgets/docker', {
      method: 'POST',
      body: { containerId, action },
    }),

  // ============ 系统监控 ============

  systemKey: '/api/widgets/system' as const,
  getSystemStats: (_key?: string, opts: { signal?: AbortSignal } = {}) =>
    request<import('@/types').SystemStats>('/api/widgets/system', {
      signal: opts?.signal,
    }),

  // ============ qBittorrent 数据 ============

  /** SWR key：qBittorrent 下载状态 */
  qbittorrentKey: '/api/widgets/qbittorrent' as const,
  getQbittorrentStats: (_key?: string, opts: { signal?: AbortSignal } = {}) =>
    request<QbittorrentStats>('/api/widgets/qbittorrent', {
      signal: opts?.signal,
    }),

  /** 手动验证连接（添加 / 设置弹窗保存时用，绕过自动重试退避） */
  validateQbittorrentConnection: () =>
    request<QbittorrentStats>('/api/widgets/qbittorrent?force=1'),

  /** qBittorrent 集成配置读取（添加 widget 时判断是否需要就地配置） */
  getQbittorrentConfig: () =>
    request<QbittorrentConfigView>('/api/widgets/qbittorrent/config'),
};
