/**
 * 卡片使用记录（仅存浏览器 localStorage）
 *
 * 借 nextDash 的 Smart Collections：
 * - 记录每张卡片的点击次数与最近打开时间
 * - 首页展示「最近打开」「最常使用」快捷条
 */

const STORAGE_KEY = 'navdeck:card-usage';
/** 使用记录变化事件：首页任何位置记录点击后，快捷访问条即时刷新 */
export const CARD_USAGE_CHANGE_EVENT = 'navdeck-card-usage-change';
const RECENT_LIMIT = 6;
const FREQUENT_LIMIT = 5;
const MAX_RECORDS = 200;

export interface CardUsageRecord {
  id: string;
  count: number;
  lastAt: number;
}

export function loadCardUsage(): CardUsageRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CardUsageRecord =>
          !!item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.count === 'number' &&
          typeof item.lastAt === 'number',
      )
      .slice(0, MAX_RECORDS);
  } catch {
    return [];
  }
}

export function saveCardUsage(records: CardUsageRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(records.slice(0, MAX_RECORDS)),
    );
    window.dispatchEvent(
      new CustomEvent(CARD_USAGE_CHANGE_EVENT, { detail: records }),
    );
  } catch {
    // 私密模式 / 存储配额不足时静默忽略
  }
}

/** 记录一次点击，返回更新后的完整记录 */
export function recordCardUsage(
  records: CardUsageRecord[],
  cardId: string,
  now = Date.now(),
): CardUsageRecord[] {
  const existing = records.find((item) => item.id === cardId);
  const next = existing
    ? records.map((item) =>
        item.id === cardId
          ? { ...item, count: item.count + 1, lastAt: now }
          : item,
      )
    : [...records, { id: cardId, count: 1, lastAt: now }];
  next.sort((a, b) => b.lastAt - a.lastAt);
  return next.slice(0, MAX_RECORDS);
}

/** 最近打开过的卡片 id（按时间倒序） */
export function getRecentCardIds(
  records: CardUsageRecord[],
  limit = RECENT_LIMIT,
): string[] {
  return [...records]
    .sort((a, b) => b.lastAt - a.lastAt)
    .slice(0, limit)
    .map((item) => item.id);
}

/** 最常使用的卡片 id（按次数倒序） */
export function getFrequentCardIds(
  records: CardUsageRecord[],
  limit = FREQUENT_LIMIT,
): string[] {
  return [...records]
    .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)
    .slice(0, limit)
    .map((item) => item.id);
}
