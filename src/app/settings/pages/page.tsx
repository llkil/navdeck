import { VStack } from '@astryxdesign/core/VStack';
import {
  type WorkspaceCategoryOption,
  WorkspaceManager,
} from '@/components/settings/WorkspaceManager';
import { prisma } from '@/lib/db';
import { getUserPreference } from '@/lib/preferences';
import { normalizeWorkspaces } from '@/lib/workspaces';

export const dynamic = 'force-dynamic';

/** 页面设置页：管理首页的多页面工作区 */
export default async function PagesSettingsPage() {
  const [categories, rawWorkspaces] = await Promise.all([
    prisma.category.findMany({
      orderBy: { order: 'asc' },
      select: { id: true, name: true, color: true },
    }),
    getUserPreference<unknown>('workspaces', []),
  ]);

  const options: WorkspaceCategoryOption[] = categories.map((category) => ({
    id: category.id,
    name: category.name,
    color: category.color,
  }));

  return (
    <VStack gap={6}>
      <WorkspaceManager
        initialWorkspaces={normalizeWorkspaces(rawWorkspaces)}
        categories={options}
      />
    </VStack>
  );
}
