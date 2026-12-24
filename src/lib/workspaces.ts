import type { Workspace } from '@/types';

/** 工作区里代表「未分类」的特殊分类 id */
export const WORKSPACE_UNCLASSIFIED_ID = '__unclassified__';

/** 最多允许的页面数 */
export const WORKSPACE_MAX = 8;
/** 页面名称最大长度 */
export const WORKSPACE_NAME_MAX = 20;
/** 单个页面最多勾选的分类数 */
export const WORKSPACE_CATEGORY_MAX = 100;

/**
 * 规范化工作区配置（来自偏好 / 备份的不可信数据）
 *
 * - 丢弃结构不合法的项
 * - 去重 id 与 categoryIds
 * - 截断超长字段并限制页面数量
 */
export function normalizeWorkspaces(raw: unknown): Workspace[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: Workspace[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const id =
      typeof record.id === 'string' ? record.id.trim().slice(0, 64) : '';
    const name =
      typeof record.name === 'string'
        ? record.name.trim().slice(0, WORKSPACE_NAME_MAX)
        : '';
    if (!id || !name || seenIds.has(id)) continue;

    const categoryIds = Array.isArray(record.categoryIds)
      ? [
          ...new Set(
            record.categoryIds
              .filter(
                (value): value is string =>
                  typeof value === 'string' && value.trim().length > 0,
              )
              .map((value) => value.trim().slice(0, 64)),
          ),
        ].slice(0, WORKSPACE_CATEGORY_MAX)
      : [];

    seenIds.add(id);
    result.push({ id, name, categoryIds });
    if (result.length >= WORKSPACE_MAX) break;
  }

  return result;
}

/** 统计某个工作区涵盖的卡片数量（用于页面标签上的计数） */
export function countWorkspaceCards(
  workspace: Workspace,
  categories: { id: string; cards?: unknown[] }[],
  unclassifiedCount: number,
): number {
  let total = workspace.categoryIds.includes(WORKSPACE_UNCLASSIFIED_ID)
    ? unclassifiedCount
    : 0;
  for (const category of categories) {
    if (workspace.categoryIds.includes(category.id)) {
      total += category.cards?.length ?? 0;
    }
  }
  return total;
}
