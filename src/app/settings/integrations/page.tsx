import { VStack } from '@astryxdesign/core/VStack';
import { CalendarSyncSettings } from '@/components/settings/CalendarSyncSettings';
import { LuckyConfigForm } from '@/components/settings/LuckyConfigForm';
import { prisma } from '@/lib/db';
import {
  getCalendarSettings,
  getCalendarSyncStatus,
} from '@/services/calendar';
import {
  getLegacySyncProvider,
  getLuckyConfig,
  getMissingLuckyCards,
} from '@/services/lucky';
import type { Category } from '@/types';

export const dynamic = 'force-dynamic';

/**
 * 集成设置页
 *
 * 集成配置：
 * - 配置 Lucky 或 Gately 后台地址与令牌
 * - 手动触发同步拉取反代规则
 *
 * qBittorrent 连接不在此页配置：添加「qBittorrent」widget 时就地填写，
 * 已添加的通过 widget 右键「重新设置」修改。
 */
export default async function IntegrationsSettingsPage() {
  const [
    initialProvider,
    lucky,
    gately,
    categories,
    luckyMissing,
    gatelyMissing,
    calendarSettings,
    calendarStatus,
  ] = await Promise.all([
    getLegacySyncProvider(),
    getLuckyConfig('lucky'),
    getLuckyConfig('gately'),
    prisma.category.findMany({
      orderBy: { order: 'asc' },
      select: { id: true, name: true, icon: true, color: true, order: true },
    }),
    getMissingLuckyCards('lucky'),
    getMissingLuckyCards('gately'),
    getCalendarSettings(),
    getCalendarSyncStatus(),
  ]);

  const initialCategories: Category[] = categories.map((c) => ({
    ...c,
    icon: c.icon ?? null,
    color: c.color ?? null,
  }));

  return (
    <VStack gap={6}>
      <LuckyConfigForm
        initialProvider={initialProvider}
        initialConfigs={{ lucky, gately }}
        categories={initialCategories}
        initialMissingCards={{ lucky: luckyMissing, gately: gatelyMissing }}
      />
      <CalendarSyncSettings
        initialSettings={calendarSettings}
        initialStatus={calendarStatus}
      />
    </VStack>
  );
}
