'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import useSWR from 'swr';
import {
  EMPTY_PENDING_DELETE_SET,
  widgetPendingDeletes,
} from '@/lib/pending-delete';
import { ApiError } from '@/lib/request/ApiError';
import { widgetsApi } from '@/services/widgets';
import type { WidgetInstance, WidgetKey, WidgetSize } from '@/types';

const getEmptyHiddenSet = () => EMPTY_PENDING_DELETE_SET;

interface UseWidgetInstancesResult {
  /** 所有 widget 实例（按 order 排序） */
  instances: WidgetInstance[];
  isLoading: boolean;
  /** 添加实例（添加到末尾），成功返回新实例，失败返回 null */
  addInstance: (
    widgetKey: WidgetKey,
    size?: WidgetSize,
  ) => Promise<WidgetInstance | null>;
  /** 可撤销删除：乐观隐藏移除，返回 accepted/undo/commit（配合 useUndoableDelete） */
  removeInstanceDeferred: (id: string) => {
    accepted: boolean;
    undo: () => void;
    commit: () => Promise<void>;
  };
  /** 批量写入自由布局坐标（拖拽落点） */
  setInstancePositions: (
    moves: Array<{ id: string; x: number; y: number }>,
  ) => Promise<void>;
  /** 窄列模式拖拽后按视觉顺序持久化 order */
  setInstanceOrder: (
    moves: Array<{ id: string; order: number }>,
  ) => Promise<void>;
  /** 四角拖动缩放后批量保存 x/y/w/h（自定义宽高，4 列网格单位） */
  setInstanceGeometry: (
    changes: Array<{ id: string; x: number; y: number; w: number; h: number }>,
  ) => Promise<void>;
  /** 更新实例尺寸 */
  setInstanceSize: (id: string, size: WidgetSize) => Promise<void>;
  /** 右键菜单无级调节挂件文字大小（80–180，百分比） */
  setInstanceFontScale: (id: string, fontScale: number) => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * Widget 实例 hook（多实例模型）
 *
 * - useSWR 拉取实例列表
 * - mutation 后乐观更新
 */
export function useWidgetInstances(): UseWidgetInstancesResult {
  const {
    data: instData,
    isLoading: instLoading,
    mutate: instMutate,
  } = useSWR(widgetsApi.instancesKey, widgetsApi.listInstances);

  const hiddenWidgetIds = useSyncExternalStore(
    widgetPendingDeletes.subscribe,
    widgetPendingDeletes.getSnapshot,
    getEmptyHiddenSet,
  );

  // SWR 拉回服务端列表时对账，已确认且服务端已移除的 id 自动清理，未到期的保持隐藏
  useEffect(() => {
    if (!instData) return;
    widgetPendingDeletes.reconcile(instData.items.map((i) => i.id));
  }, [instData]);

  // 错误由 errorMiddleware 统一处理

  const instances = useMemo(
    () =>
      (instData?.items ?? [])
        .filter((i) => !hiddenWidgetIds.has(i.id))
        .slice()
        .sort((a, b) => a.order - b.order),
    [instData, hiddenWidgetIds],
  );
  const isLoading = instLoading && !instData;

  const addInstance = useCallback(
    async (widgetKey: WidgetKey, size: WidgetSize = 'M') => {
      // 乐观更新：先 append 到末尾
      const tempId = `temp-${Date.now()}`;
      await instMutate(
        (prev) => {
          if (!prev) return prev;
          const nextOrder =
            prev.items.length > 0
              ? Math.max(...prev.items.map((i) => i.order)) + 1
              : 0;
          return {
            items: [
              ...prev.items,
              {
                id: tempId,
                widgetKey,
                order: nextOrder,
                size,
                x: null,
                y: null,
                w: null,
                h: null,
                fontScale: null,
              },
            ],
          };
        },
        { revalidate: false },
      );
      try {
        const created = await widgetsApi.createInstance({ widgetKey, size });
        // 用真实 id 替换 tempId
        await instMutate(
          (prev) => {
            if (!prev) return prev;
            return {
              items: prev.items.map((i) => (i.id === tempId ? created : i)),
            };
          },
          { revalidate: false },
        );
        return created;
      } catch (e) {
        console.error('添加 widget 实例失败', e);
        await instMutate(); // 回滚
        return null;
      }
    },
    [instMutate],
  );

  /** 可撤销删除：通过待删隐藏集隔离乐观态，撤销/失败仅恢复自身，SWR 重验证不闪回 */
  const removeInstanceDeferred = useCallback(
    (
      id: string,
    ): {
      accepted: boolean;
      undo: () => void;
      commit: () => Promise<void>;
    } => {
      const accepted = widgetPendingDeletes.markPending(id);
      return {
        accepted,
        undo: () => {
          widgetPendingDeletes.restore(id);
        },
        commit: async () => {
          try {
            await widgetsApi.deleteInstance(id);
          } catch (e) {
            // 实例已不存在（最后一个日期项删除时已被服务端级联移除）视为成功
            if (!(e instanceof ApiError && e.status === 404)) {
              console.error('删除 widget 实例失败', e);
              widgetPendingDeletes.restore(id);
              return;
            }
          }
          widgetPendingDeletes.markConfirmed(id);
          await instMutate(
            (cur) =>
              cur ? { items: cur.items.filter((i) => i.id !== id) } : cur,
            { revalidate: false },
          );
        },
      };
    },
    [instMutate],
  );

  /** 批量写入自由布局坐标（拖拽落点） */
  const setInstancePositions = useCallback(
    async (moves: Array<{ id: string; x: number; y: number }>) => {
      // 乐观更新
      await instMutate(
        (prev) => {
          if (!prev) return prev;
          return {
            items: prev.items.map((i) => {
              const m = moves.find((mv) => mv.id === i.id);
              return m ? { ...i, x: m.x, y: m.y } : i;
            }),
          };
        },
        { revalidate: false },
      );
      try {
        await Promise.all(
          moves.map((m) => widgetsApi.updateInstance(m.id, { x: m.x, y: m.y })),
        );
      } catch (e) {
        console.error('保存 widget 位置失败', e);
        await instMutate();
      }
    },
    [instMutate],
  );

  const setInstanceOrder = useCallback(
    async (moves: Array<{ id: string; order: number }>) => {
      // 乐观更新
      await instMutate(
        (prev) => {
          if (!prev) return prev;
          return {
            items: prev.items.map((i) => {
              const m = moves.find((mv) => mv.id === i.id);
              return m ? { ...i, order: m.order } : i;
            }),
          };
        },
        { revalidate: false },
      );
      try {
        await Promise.all(
          moves.map((m) => widgetsApi.updateInstance(m.id, { order: m.order })),
        );
      } catch (e) {
        console.error('保存 widget 顺序失败', e);
        await instMutate();
      }
    },
    [instMutate],
  );

  const setInstanceGeometry = useCallback(
    async (
      changes: Array<{
        id: string;
        x: number;
        y: number;
        w: number;
        h: number;
      }>,
    ) => {
      // 乐观更新坐标与自定义尺寸；size 同步为推导档位，供组件切换密度
      await instMutate(
        (prev) => {
          if (!prev) return prev;
          return {
            items: prev.items.map((i) => {
              const change = changes.find((c) => c.id === i.id);
              if (!change) return i;
              return {
                ...i,
                x: change.x,
                y: change.y,
                w: change.w,
                h: change.h,
                size: change.h <= 3 ? 'S' : change.w >= 2 ? 'L' : 'M',
              };
            }),
          };
        },
        { revalidate: false },
      );
      try {
        await Promise.all(
          changes.map((change) =>
            widgetsApi.updateInstance(change.id, {
              x: change.x,
              y: change.y,
              w: change.w,
              h: change.h,
            }),
          ),
        );
      } catch (e) {
        console.error('保存 widget 尺寸失败', e);
        await instMutate();
      }
    },
    [instMutate],
  );

  const setInstanceSize = useCallback(
    async (id: string, size: WidgetSize) => {
      // 乐观更新：切回预设档位时清空自定义宽高
      await instMutate(
        (prev) => {
          if (!prev) return prev;
          return {
            items: prev.items.map((i) =>
              i.id === id ? { ...i, size, w: null, h: null } : i,
            ),
          };
        },
        { revalidate: false },
      );
      try {
        await widgetsApi.updateInstance(id, { size });
      } catch (e) {
        console.error('更新 widget 尺寸失败', e);
        await instMutate();
      }
    },
    [instMutate],
  );

  const setInstanceFontScale = useCallback(
    async (id: string, fontScale: number) => {
      // 乐观更新：滑块拖动后立即回写缓存，失败再整体回滚
      await instMutate(
        (prev) => {
          if (!prev) return prev;
          return {
            items: prev.items.map((i) =>
              i.id === id ? { ...i, fontScale } : i,
            ),
          };
        },
        { revalidate: false },
      );
      try {
        await widgetsApi.updateInstance(id, { fontScale });
      } catch (e) {
        console.error('保存 widget 字体大小失败', e);
        await instMutate();
      }
    },
    [instMutate],
  );

  const refresh = useCallback(async () => {
    await instMutate();
  }, [instMutate]);

  return {
    instances,
    isLoading,
    addInstance,
    removeInstanceDeferred,
    setInstancePositions,
    setInstanceOrder,
    setInstanceGeometry,
    setInstanceSize,
    setInstanceFontScale,
    refresh,
  };
}
