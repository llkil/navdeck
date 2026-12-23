import { CATEGORY_FILTER_MODE_DEFAULT, type CategoryFilterMode } from '@/types';

/** 从用户偏好值安全归一化分类筛选条模式 */
export function normalizeCategoryFilterMode(
  value: unknown,
): CategoryFilterMode {
  return value === 'always' || value === 'off' || value === 'auto'
    ? value
    : CATEGORY_FILTER_MODE_DEFAULT;
}

/** 按显示模式与分组数量决定是否显示分类筛选条 */
export function shouldShowCategoryFilter(
  mode: CategoryFilterMode,
  filterGroupCount: number,
): boolean {
  if (mode === 'off') return false;
  if (mode === 'always') return true;
  return filterGroupCount > 1;
}
