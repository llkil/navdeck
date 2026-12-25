'use client';

import {
  ContextMenu,
  ContextMenuDivider,
  ContextMenuItem,
} from '@astryxdesign/core/ContextMenu';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  Minus,
  Network,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
} from 'lucide-react';
import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  GridLayout,
  type LayoutItem,
  useContainerWidth,
  verticalCompactor,
} from 'react-grid-layout';
import useSWR from 'swr';
import {
  QB_RECONFIGURE_OPEN_EVENT,
  WIDGET_CONFIG_OPEN_EVENT,
} from '@/components/widgets/widget-events';
import {
  MEDIA_SLIDE_INTERVAL_OPTIONS,
  normalizeMediaSlideIntervalSec,
} from '@/lib/media-library';
import { request } from '@/lib/request/request';
import {
  clampWidgetFontScale,
  resolveWidgetFontScale,
  WIDGET_FONT_SCALE_DEFAULT,
  WIDGET_FONT_SCALE_MAX,
  WIDGET_FONT_SCALE_MIN,
} from '@/lib/widget-font-scale';
import {
  DATE_ITEM_WIDGET_KEYS,
  getWidgetSupportedSizes,
  WIDGET_REGISTRY,
} from '@/lib/widgets/registry';
import { type DockerStats, widgetsApi } from '@/services/widgets';
import type {
  DateItemWidgetKey,
  QbittorrentStats,
  SystemStats,
  WidgetInstance,
  WidgetSize,
} from '@/types';
import { QbittorrentReconfigureDialog } from './QbittorrentReconfigureDialog';
import { WIDGET_RENDERERS } from './registry';
import {
  buildWidgetLayout,
  computeWidgetFitScale,
  deriveWidgetSize,
  fillMissingPositions,
  getWidgetDimensions,
  resolveLayoutMode,
  WIDGET_GRID_COLUMNS,
  WIDGET_GRID_MARGIN_X,
  type WidgetLayoutMode,
} from './widget-grid-layout';

// 44px 基准行高（根字号 16px）：S 卡 96px / M·L 卡 200px。
// widget 内容全部按 rem 排版，行高必须随根字号等比缩放，
// 否则 125%/150% 字号偏好下固定卡高装不下放大后的内容，
// M·L 卡会真实截断（如 NAS L 截 30px）。
const ROW_HEIGHT = 44;
const MARGIN: [number, number] = [WIDGET_GRID_MARGIN_X, 8];

const INITIAL_DOCKER_STATS: DockerStats = {
  available: false,
  status: {
    running: 0,
    total: 0,
    stopped: 0,
    runningNames: [],
    containers: [],
  },
  resource: {
    cpuPercent: 0,
    memoryPercent: 0,
    diskReadBytesPerSec: 0,
    diskWriteBytesPerSec: 0,
  },
  engine: { images: 0, serverVersion: '', cpus: 0, memTotalBytes: 0 },
};

const INITIAL_SYSTEM_STATS: SystemStats = {
  available: false,
  hostname: '',
  platform: '',
  uptimeSeconds: 0,
  cpuPercent: 0,
  cpuCores: 0,
  loadAvg: [0, 0, 0],
  memTotalBytes: 0,
  memUsedBytes: 0,
  memPercent: 0,
  diskTotalBytes: 0,
  diskUsedBytes: 0,
  diskPercent: 0,
  netRxBytesPerSec: 0,
  netTxBytesPerSec: 0,
};

const INITIAL_QB_STATS: QbittorrentStats = {
  available: false,
  error: null,
  summary: {
    downloadSpeed: 0,
    uploadSpeed: 0,
    downloading: 0,
    seeding: 0,
    paused: 0,
  },
  lifetime: { uploaded: 0, downloaded: 0, total: 0 },
  freeSpace: null,
  queue: [],
};

/**
 * ContextMenu 包裹器：强制 trigger wrapper 填满父容器
 *
 * Astryx ContextMenu 的 trigger wrapper 默认无 height/width，
 * 在 commit 阶段的 ref callback 中设为 100%，使 widget 内容能正确填充
 * RGL grid item，同时避免渲染期修改 ref。
 */
function WidgetContextMenu({
  menuContent,
  label,
  menuWidth = 184,
  children,
}: {
  menuContent: ReactNode;
  label: string;
  menuWidth?: number;
  children: ReactNode;
}) {
  const fillContextMenuTrigger = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    node.style.height = '100%';
    node.style.width = '100%';
  }, []);
  return (
    <ContextMenu
      ref={fillContextMenuTrigger}
      menuContent={menuContent}
      menuWidth={menuWidth}
      size="sm"
      label={label}
      presentation="adaptive"
    >
      {children}
    </ContextMenu>
  );
}

/** 规范化实例尺寸：超出 widget 支持范围的旧尺寸降级到支持的默认尺寸（如 'M'） */
function normalizeInstance(inst: WidgetInstance): WidgetInstance {
  const supported = getWidgetSupportedSizes(inst.widgetKey);
  if (!supported.includes(inst.size)) {
    const fallback = (
      supported.includes('M') ? 'M' : supported[0]
    ) as WidgetSize;
    return { ...inst, size: fallback };
  }
  return inst;
}

// 进入编辑模式（右键菜单「编辑」项触发）
function enterEditMode() {
  window.dispatchEvent(new CustomEvent('edit-mode-change', { detail: true }));
}

// 打开日期类 widget 的配置弹窗（widget 内部监听该事件）
function openWidgetConfig(instanceId: string) {
  window.dispatchEvent(
    new CustomEvent(WIDGET_CONFIG_OPEN_EVENT, {
      detail: { instanceId },
    }),
  );
}

interface WidgetMenuCallbacks {
  onResize: (id: string, size: WidgetSize) => Promise<void>;
  /** 字体大小滑块实时预览（防抖后由网格统一持久化） */
  onFontScalePreview: (id: string, fontScale: number) => void;
  /** 当前展示的字号百分比（含未落库的拖动预览值） */
  getFontScale: (inst: WidgetInstance) => number;
  onRemove: (id: string) => void;
  /** qBittorrent：跳转集成设置重新配置 qB 连接 */
  onReconfigureQb: () => void;
}

const WIDGET_SIZES: Array<{ value: WidgetSize; label: string }> = [
  { value: 'S', label: '小' },
  { value: 'M', label: '中' },
  { value: 'L', label: '大' },
];

// 菜单内保留 segmented 视觉，但使用 menuitemradio 保证上下键可达
function WidgetSizeMenuControl({
  inst,
  onResize,
}: {
  inst: WidgetInstance;
  onResize: WidgetMenuCallbacks['onResize'];
}) {
  const supported = getWidgetSupportedSizes(inst.widgetKey);
  const sizeOptions = WIDGET_SIZES.filter(({ value }) =>
    supported.includes(value),
  );
  // 四角拖动过尺寸后，预设档位都不再是「精确命中」；点任意档位可恢复预设
  const isCustomSize = inst.w != null || inst.h != null;

  return (
    <VStack gap={1} className="px-2 pt-1 pb-1">
      <Text type="supporting" className="text-eyebrow">
        尺寸
      </Text>
      <HStack
        gap={0.5}
        width="100%"
        role="group"
        aria-label="Widget 尺寸"
        className="rounded-control bg-neutral p-1"
      >
        {sizeOptions.map(({ value, label }) => {
          const isSelected = inst.size === value && !isCustomSize;
          return (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={isSelected}
              tabIndex={-1}
              onClick={() => {
                if (!isSelected) {
                  void onResize(inst.id, value);
                }
              }}
              className={`flex-1 rounded-control px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                isSelected
                  ? 'bg-surface font-semibold text-primary shadow-sm'
                  : 'font-medium text-primary hover:bg-overlay-hover'
              }`}
            >
              {label}
            </button>
          );
        })}
      </HStack>
    </VStack>
  );
}

// 挂件文字大小：滑块无级调节，加减按钮每次 5%，可一键恢复默认 120%
function WidgetFontScaleControl({
  inst,
  percent,
  onChange,
}: {
  inst: WidgetInstance;
  percent: number;
  onChange: WidgetMenuCallbacks['onFontScalePreview'];
}) {
  const setPercent = (value: number) => onChange(inst.id, value);
  const stopMenuKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    // 方向键留给滑块自身，避免被菜单的 roving focus 抢走
    e.stopPropagation();
  };
  // 菜单的按压模型只对 role=menuitem/menuitemradio 的行派发 click，
  // 普通按钮的原生 click 会被吞掉；因此加减/重置按钮都声明 role="menuitem"，
  // 与尺寸预设按钮同一机制，鼠标与触摸都能可靠触发，且不会关闭菜单。
  return (
    <VStack gap={1} className="px-2 pt-1 pb-1">
      <div className="flex items-center justify-between gap-2">
        <Text type="supporting" className="text-eyebrow">
          字体大小
        </Text>
        <span className="text-xs font-semibold tabular-nums text-primary">
          {percent}%
        </span>
      </div>
      <div
        className="flex items-center gap-1.5"
        role="group"
        aria-label="挂件字体大小"
      >
        <button
          type="button"
          role="menuitem"
          aria-label="减小字体"
          title="减小字体（-5%）"
          tabIndex={-1}
          onClick={() => setPercent(percent - 5)}
          className="flex size-6 shrink-0 items-center justify-center rounded-control border border-border text-secondary transition-colors hover:bg-overlay-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Minus size={12} />
        </button>
        <input
          type="range"
          min={WIDGET_FONT_SCALE_MIN}
          max={WIDGET_FONT_SCALE_MAX}
          step={1}
          value={percent}
          aria-label="挂件字体大小百分比"
          onChange={(e) => setPercent(Number(e.target.value))}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onKeyDown={stopMenuKey}
          className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--color-accent)]"
        />
        <button
          type="button"
          role="menuitem"
          aria-label="增大字体"
          title="增大字体（+5%）"
          tabIndex={-1}
          onClick={() => setPercent(percent + 5)}
          className="flex size-6 shrink-0 items-center justify-center rounded-control border border-border text-secondary transition-colors hover:bg-overlay-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Plus size={12} />
        </button>
      </div>
      <div className="flex items-center justify-between text-[10px] text-tertiary">
        <span>小</span>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => setPercent(WIDGET_FONT_SCALE_DEFAULT)}
          className="inline-flex items-center gap-1 rounded-control px-1 py-0.5 transition-colors hover:bg-overlay-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          title="恢复默认字号"
        >
          <RotateCcw size={10} />
          默认 {WIDGET_FONT_SCALE_DEFAULT}%
        </button>
        <span>大</span>
      </div>
    </VStack>
  );
}

interface MediaConfigResponse {
  configured: boolean;
  config: {
    url: string;
    provider: string;
    name?: string;
    hasApiKey: boolean;
    slideIntervalSec?: number;
  };
}

// 媒体库卡片右键菜单里的「轮播时间」：与卡片内部读同一份 SWR 缓存（同一 key），
// 改完立刻生效并持久化到媒体库实例配置，5 个档位：关闭 / 5 / 10 / 15 / 30 秒
function MediaSlideIntervalControl({ instanceId }: { instanceId: string }) {
  const key = `/api/widgets/media-library?instanceId=${encodeURIComponent(instanceId)}`;
  const { data, mutate } = useSWR<MediaConfigResponse>(key, (url: string) =>
    request<MediaConfigResponse>(url),
  );
  const [saving, setSaving] = useState(false);
  const configured = Boolean(data?.configured);
  const value = normalizeMediaSlideIntervalSec(data?.config?.slideIntervalSec);

  const handleSelect = async (sec: number) => {
    if (!data?.configured || saving || sec === value) return;
    const snapshot = data;
    setSaving(true);
    // 乐观更新缓存：卡片轮播计时器立刻按新间隔重新计时
    void mutate(
      {
        ...snapshot,
        config: { ...snapshot.config, slideIntervalSec: sec },
      },
      { revalidate: false },
    );
    try {
      await request('/api/widgets/media-library', {
        method: 'PUT',
        body: {
          instanceId,
          url: snapshot.config.url,
          provider: snapshot.config.provider,
          name: snapshot.config.name ?? '',
          slideIntervalSec: sec,
        },
      });
      void mutate();
    } catch {
      // 保存失败（连接校验不通过等）回滚为原间隔
      void mutate(snapshot, { revalidate: false });
      void mutate();
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack gap={1} className="px-2 pt-1 pb-1">
      <div className="flex items-center justify-between gap-2">
        <Text type="supporting" className="text-eyebrow">
          轮播时间
        </Text>
        <span className="text-xs font-semibold tabular-nums text-primary">
          {!configured ? '—' : value === 0 ? '关闭' : `${value} 秒`}
        </span>
      </div>
      <HStack
        gap={0.5}
        width="100%"
        role="group"
        aria-label="媒体库轮播时间"
        className="rounded-control bg-neutral p-1"
      >
        {MEDIA_SLIDE_INTERVAL_OPTIONS.map((sec) => {
          const isSelected = configured && value === sec;
          return (
            <button
              key={sec}
              type="button"
              role="menuitemradio"
              aria-checked={isSelected}
              tabIndex={-1}
              disabled={!configured || saving}
              onClick={() => void handleSelect(sec)}
              className={`flex-1 rounded-control px-1 py-1 text-[11px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 ${
                isSelected
                  ? 'bg-surface font-semibold text-primary shadow-sm'
                  : 'font-medium text-primary hover:bg-overlay-hover'
              }`}
            >
              {sec === 0 ? '关闭' : `${sec}秒`}
            </button>
          );
        })}
      </HStack>
      {!configured && (
        <span className="text-[10px] text-tertiary">
          先点击「设置」完成媒体库连接
        </span>
      )}
    </VStack>
  );
}

// 右键菜单：尺寸是一组状态选项，用紧凑 segmented control 直接嵌入菜单
function getWidgetMenuContent(inst: WidgetInstance, cb: WidgetMenuCallbacks) {
  return (
    <>
      <ContextMenuItem
        icon={<Pencil size={14} />}
        label="编辑布局"
        onClick={enterEditMode}
      />
      {DATE_ITEM_WIDGET_KEYS.includes(inst.widgetKey as DateItemWidgetKey) && (
        <ContextMenuItem
          icon={<Settings size={14} />}
          label="设置"
          onClick={() => openWidgetConfig(inst.id)}
        />
      )}
      {inst.widgetKey === 'qbittorrent' && (
        <ContextMenuItem
          icon={<Settings size={14} />}
          label="设置"
          onClick={cb.onReconfigureQb}
        />
      )}
      {(inst.widgetKey === 'weather' ||
        inst.widgetKey === 'rss' ||
        inst.widgetKey === 'media-library' ||
        inst.widgetKey === 'lucky-waf') && (
        <ContextMenuItem
          icon={<Settings size={14} />}
          label="设置"
          onClick={() => openWidgetConfig(inst.id)}
        />
      )}
      {inst.widgetKey === 'port-helper' && (
        <ContextMenuItem
          icon={<Network size={14} />}
          label="端口速查"
          onClick={() => openWidgetConfig(inst.id)}
        />
      )}
      <ContextMenuDivider />
      <WidgetSizeMenuControl inst={inst} onResize={cb.onResize} />
      <ContextMenuDivider />
      <WidgetFontScaleControl
        inst={inst}
        percent={cb.getFontScale(inst)}
        onChange={cb.onFontScalePreview}
      />
      {inst.widgetKey === 'media-library' && (
        <>
          <ContextMenuDivider />
          <MediaSlideIntervalControl instanceId={inst.id} />
        </>
      )}
      <ContextMenuDivider />
      <ContextMenuItem
        icon={<Trash2 size={14} />}
        label="删除"
        variant="destructive"
        onClick={() => cb.onRemove(inst.id)}
      />
    </>
  );
}
interface WidgetGridProps {
  instances: WidgetInstance[];
  isEditMode: boolean;
  onMove: (moves: Array<{ id: string; x: number; y: number }>) => Promise<void>;
  onReorder: (moves: Array<{ id: string; order: number }>) => Promise<void>;
  onResize: (id: string, size: WidgetSize) => Promise<void>;
  /** 拖动四角缩放：批量保存 x/y/w/h */
  onGeometryChange: (
    changes: Array<{ id: string; x: number; y: number; w: number; h: number }>,
  ) => Promise<void>;
  /** 右键菜单字体大小调节（防抖后保存） */
  onFontScaleChange: (id: string, fontScale: number) => Promise<void>;
  onRemove: (id: string) => void;
}

/**
 * Widget 网格区（react-grid-layout v2 驱动）
 *
 * 负责 docker 数据轮询、instances → layout 映射、拖拽排序回写、
 * 每个实例的右键菜单；栏级 chrome（标题/配置弹窗/添加流程）在 WidgetBar。
 */
export function WidgetGrid({
  instances,
  isEditMode,
  onMove,
  onReorder,
  onResize,
  onGeometryChange,
  onFontScaleChange,
  onRemove,
}: WidgetGridProps) {
  // RGL v2：useContainerWidth 替代 WidthProvider HOC
  const { width, containerRef, mounted } = useContainerWidth({
    measureBeforeMount: true,
  });

  // 列数模式只信容器实测宽（4 / 2 / 1 列，见 resolveLayoutMode），
  // 不引入视口断点：容器和视口之间隔着 AppShell 内边距与滚动条，
  // 混用两套阈值会出现「容器已放不下 4 列、视口却仍判宽」的挤压带。
  //
  // 为什么不用 ResponsiveGridLayout：响应式包装层的断点记账（内部
  // layouts 映射）会因 matchMedia 先于 ResizeObserver 触发而写进
  // 过期宽度，回大屏后被永久钳在旧布局。plain GridLayout 没有
  // 断点状态机，layout prop 是唯一事实来源，从根上消除该路径。
  const [layoutMode, setLayoutMode] = useState<WidgetLayoutMode | null>(null);
  const [qbReconfigureOpen, setQbReconfigureOpen] = useState(false);

  // 字体大小拖动预览：先本地即时生效，停止拖动 350ms 后再落库
  const [fontDrafts, setFontDrafts] = useState<Record<string, number>>({});
  const fontTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  useEffect(() => {
    const timers = fontTimers.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const getDisplayFontScale = useCallback(
    (inst: WidgetInstance) =>
      fontDrafts[inst.id] ?? resolveWidgetFontScale(inst.fontScale),
    [fontDrafts],
  );

  const handleFontScalePreview = useCallback(
    (id: string, raw: number) => {
      const next = clampWidgetFontScale(raw);
      setFontDrafts((prev) =>
        prev[id] === next ? prev : { ...prev, [id]: next },
      );
      const pending = fontTimers.current.get(id);
      if (pending) clearTimeout(pending);
      const timer = setTimeout(() => {
        fontTimers.current.delete(id);
        void onFontScaleChange(id, next).finally(() => {
          // 仅当没有更新一轮拖动时才清掉草稿；服务端值已由乐观更新写入
          setFontDrafts((prev) => {
            if (prev[id] !== next) return prev;
            const { [id]: _removed, ...rest } = prev;
            return rest;
          });
        });
      }, 350);
      fontTimers.current.set(id, timer);
    },
    [onFontScaleChange],
  );

  const { data: dockerData, mutate: mutateDocker } = useSWR(
    widgetsApi.dockerKey,
    widgetsApi.getDockerStats,
    // Docker 状态变化靠轮询发现；5 秒足够接近实时且不会压垮 Docker socket
    { refreshInterval: 5_000 },
  );
  const dockerStats = dockerData ?? INITIAL_DOCKER_STATS;

  const handleDockerAction = useCallback(
    async (containerId: string, action: 'start' | 'stop' | 'restart') => {
      await widgetsApi.controlDockerContainer(containerId, action);
      await mutateDocker();
    },
    [mutateDocker],
  );

  // qB 数据仅在存在 qBittorrent 实例时轮询（SWR key 为 null 不发请求）
  const hasQbInstance = instances.some((i) => i.widgetKey === 'qbittorrent');
  const { data: qbData } = useSWR(
    hasQbInstance ? widgetsApi.qbittorrentKey : null,
    widgetsApi.getQbittorrentStats,
    // 下载速度接近实时感知即可，10 秒轮询对 qB WebUI 压力可忽略
    { refreshInterval: 10_000 },
  );
  const qbStats = qbData ?? INITIAL_QB_STATS;

  // 系统监控仅在需要宿主机指标的挂件存在时轮询（系统监控 / 合并后的 NAS 状态 / 存储 / 内存 / 网速 / 主机信息）
  const hasSystemInstance = instances.some((i) =>
    (
      [
        'system-monitor',
        'nas-status',
        'disk-usage',
        'memory-usage',
        'network-speed',
        'host-info',
      ] as string[]
    ).includes(i.widgetKey),
  );
  const { data: systemData } = useSWR(
    hasSystemInstance ? widgetsApi.systemKey : null,
    widgetsApi.getSystemStats,
    { refreshInterval: 5_000 },
  );
  const systemStats = systemData ?? INITIAL_SYSTEM_STATS;

  useEffect(() => {
    const handleOpenQb = () => setQbReconfigureOpen(true);
    window.addEventListener(QB_RECONFIGURE_OPEN_EVENT, handleOpenQb);
    return () => {
      window.removeEventListener(QB_RECONFIGURE_OPEN_EVENT, handleOpenQb);
    };
  }, []);

  // 列数判定必须等测宽（mounted）后再做：若用 hook 首轮的过期宽度
  // （默认 1280）先渲染、下一轮再翻列数，RGL 会把这次翻转账播成
  // 开页飞入。layoutMode 落定前不渲染网格，保证首帧就是最终布局。
  useEffect(() => {
    if (!mounted) return;
    setLayoutMode((previous) =>
      resolveLayoutMode(width, previous ?? undefined),
    );
  }, [mounted, width]);

  // 规范化后的实例列表（超出 widget 支持范围的旧尺寸优雅降级至默认支持尺寸）
  const normalizedInstances = useMemo(
    () => instances.map(normalizeInstance),
    [instances],
  );

  // 存量数据坐标回填：迁移后 x/y 为 null 的实例按 order 扫描补位并持久化
  // （渲染端 buildWidgetLayout 已兜底显示，此处负责落库）
  useEffect(() => {
    if (!mounted) return;
    if (normalizedInstances.length === 0) return;
    if (normalizedInstances.every((i) => i.x !== null && i.y !== null)) return;
    const fills = fillMissingPositions(normalizedInstances).filter((f) => {
      const inst = normalizedInstances.find((i) => i.id === f.id);
      return inst && (inst.x !== f.x || inst.y !== f.y);
    });
    if (fills.length === 0) return;
    void onMove(fills);
  }, [mounted, normalizedInstances, onMove]);

  // instances → RGL layout（坐标持久化 + 垂直紧凑：拖放后自动收敛不留空）
  const layout = useMemo<LayoutItem[]>(
    () => buildWidgetLayout(normalizedInstances, layoutMode ?? 'four'),
    [normalizedInstances, layoutMode],
  );

  // 布局项索引：拿每个实例在当前列数模式下真实占用的网格宽高（窄列模式会自动铺开），
  // 供卡片长宽自适应缩放计算使用
  const layoutById = useMemo(
    () => new Map(layout.map((item) => [item.i, item])),
    [layout],
  );

  // 行高随根字号缩放；网格 mounted 后才渲染，首帧即是最终值。
  // 字号偏好设置页与主页不同路由，返回主页时组件重挂载会重算。
  const [rowHeight, setRowHeight] = useState(ROW_HEIGHT);

  useEffect(() => {
    if (!mounted) return;
    const rootFont = parseFloat(
      getComputedStyle(document.documentElement).fontSize,
    );
    if (Number.isFinite(rootFont) && rootFont > 0) {
      setRowHeight((ROW_HEIGHT * rootFont) / 16);
    }
  }, [mounted]);

  // 拖拽结束：4 列自由布局持久化坐标；窄列（2/1 列）按最终视觉位置（y→x）
  // 推导新 order 持久化——窄列布局由 order 装箱决定，落坐标既不生效也会
  // 污染 4 列模式的自由布局
  const handleDragStop = useCallback(
    (newLayout: readonly LayoutItem[]) => {
      if ((layoutMode ?? 'four') === 'four') {
        const moves = newLayout.flatMap((l) => {
          const inst = instances.find((i) => i.id === l.i);
          if (!inst) return [];
          if (inst.x === l.x && inst.y === l.y) return [];
          return [{ id: l.i, x: l.x, y: l.y }];
        });
        if (moves.length > 0) {
          void onMove(moves);
        }
        return;
      }
      const ordered = [...newLayout].sort((a, b) => a.y - b.y || a.x - b.x);
      const moves = ordered.flatMap((l, idx) => {
        const inst = instances.find((i) => i.id === l.i);
        if (!inst || inst.order === idx) return [];
        return [{ id: l.i, order: idx }];
      });
      if (moves.length > 0) {
        void onReorder(moves);
      }
    },
    [instances, layoutMode, onMove, onReorder],
  );

  // 四角缩放结束：4 列模式保存新的 x/y/w/h；紧凑器顺带推移的其他卡片
  // 也一并落库，避免刷新后布局回弹
  const handleResizeStop = useCallback(
    (newLayout: readonly LayoutItem[]) => {
      if ((layoutMode ?? 'four') !== 'four') return;
      const changes = newLayout.flatMap((l) => {
        const inst = instances.find((i) => i.id === l.i);
        if (!inst) return [];
        const dims = getWidgetDimensions(inst);
        const nextX = l.x;
        const nextY = l.y;
        const nextW = l.w;
        const nextH = l.h;
        const sameX = inst.x === nextX;
        const sameY = inst.y === nextY;
        const sameSize = dims.w === nextW && dims.h === nextH;
        if (sameX && sameY && sameSize) return [];
        return [
          {
            id: l.i,
            x: nextX,
            y: nextY,
            w: nextW,
            h: nextH,
          },
        ];
      });
      if (changes.length > 0) {
        void onGeometryChange(changes);
      }
    },
    [instances, layoutMode, onGeometryChange],
  );

  return (
    <div
      ref={containerRef}
      className="widget-grid-wrap relative min-h-[44px] rounded-panel transition-colors"
    >
      {/* 挂载测宽前占住一行 M 卡高度（4×44 + 3×8 边距），避免挂载后内容区塌陷再撑开 */}
      {(!mounted || !layoutMode) && <div aria-hidden className="h-[200px]" />}
      {mounted && layoutMode && (
        <GridLayout
          className={`layout ${isEditMode ? 'widget-grid-edit' : ''}`}
          width={width}
          layout={layout}
          gridConfig={{
            cols: WIDGET_GRID_COLUMNS,
            rowHeight,
            margin: MARGIN,
            containerPadding: [0, 0],
          }}
          compactor={verticalCompactor}
          dragConfig={{
            enabled: isEditMode,
            handle: '.widget-drag-handle',
            cancel: '.widget-no-drag',
            bounded: false,
            threshold: 8,
          }}
          resizeConfig={{
            // 仅在编辑模式 + 桌面 4 列自由布局启用缩放：四角同时改宽高，
            // 四边只改高（n/s）或只改宽（e/w）；
            // 窄列（2/1 列）是响应式装箱视图，不提供拖拽改尺寸
            enabled: isEditMode && layoutMode === 'four',
            handles: ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'],
          }}
          onDragStop={handleDragStop}
          onResizeStop={handleResizeStop}
        >
          {normalizedInstances.map((inst) => {
            const dims = getWidgetDimensions(inst);
            const supported = getWidgetSupportedSizes(inst.widgetKey);
            const derivedSize = deriveWidgetSize(dims.w, dims.h, supported);
            const renderSize =
              layoutMode === 'one' && derivedSize !== 'S'
                ? supported.includes('L')
                  ? 'L'
                  : derivedSize
                : derivedSize;
            // 内容随卡片实际长宽自适应：以当前档位预设尺寸为基准等比缩放字号（内容不变）。
            // 窄列模式沿用布局项实际铺开的宽高，避免宽卡里字仍然很小。
            const cellItem = layoutById.get(inst.id);
            const fitScale = computeWidgetFitScale({
              widgetKey: inst.widgetKey,
              size: renderSize,
              w: cellItem?.w ?? dims.w,
              h: cellItem?.h ?? dims.h,
              containerWidth: width,
              rowHeight,
              marginX: MARGIN[0],
              marginY: MARGIN[1],
            });
            const displayFontScale = getDisplayFontScale(inst);
            return (
              <div key={inst.id} className="relative widget-cell">
                {/* 拖拽手柄层（编辑态覆盖整个 widget） */}
                {isEditMode && (
                  <div className="widget-drag-handle absolute inset-0 z-raised" />
                )}
                {/* widget 内容 + 右键菜单 */}
                <WidgetContextMenu
                  menuContent={
                    <>
                      <Heading
                        level={3}
                        className="hidden max-md:pointer-coarse:block px-2 pb-2"
                      >
                        Widget：{WIDGET_REGISTRY[inst.widgetKey].label}
                      </Heading>
                      {getWidgetMenuContent(inst, {
                        onResize,
                        onFontScalePreview: handleFontScalePreview,
                        getFontScale: getDisplayFontScale,
                        onRemove,
                        onReconfigureQb: () => setQbReconfigureOpen(true),
                      })}
                    </>
                  }
                  label={`Widget：${WIDGET_REGISTRY[inst.widgetKey].label}`}
                  menuWidth={inst.widgetKey === 'media-library' ? 208 : 184}
                >
                  {/* @container：widget 内部用容器查询做响应式（字档/间距随单元格宽度流式变化）
                      --widget-font-scale = 用户字号倍率（默认 120%）× 卡片尺寸自适应倍率；
                      --widget-fit-scale 供内联字号（如大数字）按卡片大小单独缩放 */}
                  <div
                    className="@container relative h-full w-full overflow-hidden rounded-widget"
                    data-widget-font-scale={displayFontScale}
                    data-widget-fit-scale={fitScale}
                    style={
                      {
                        '--widget-font-scale':
                          (displayFontScale / 100) * fitScale,
                        '--widget-fit-scale': fitScale,
                      } as CSSProperties
                    }
                  >
                    {WIDGET_RENDERERS[inst.widgetKey]({
                      instance: inst,
                      // 自定义宽高时按实际尺寸推导密度档位；
                      // 真单列铺满时 M/L 内容切到更宽松的详细版（若支持 L）
                      size: renderSize,
                      gridCols: cellItem?.w ?? dims.w,
                      gridRows: cellItem?.h ?? dims.h,
                      inEditMode: isEditMode,
                      dockerStats,
                      qbStats,
                      systemStats,
                      onDockerAction: handleDockerAction,
                      onReconfigureQb: () => setQbReconfigureOpen(true),
                    })}
                  </div>
                </WidgetContextMenu>
              </div>
            );
          })}
        </GridLayout>
      )}
      <QbittorrentReconfigureDialog
        isOpen={qbReconfigureOpen}
        onOpenChange={setQbReconfigureOpen}
      />
    </div>
  );
}
