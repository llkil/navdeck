'use client';

import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  type FormMessage,
  FormSaveBar,
} from '@/components/settings/FormSaveBar';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { ApiError } from '@/lib/request/ApiError';
import {
  WORKSPACE_MAX,
  WORKSPACE_NAME_MAX,
  WORKSPACE_UNCLASSIFIED_ID,
} from '@/lib/workspaces';
import { preferencesApi } from '@/services';
import type { Workspace } from '@/types';

export interface WorkspaceCategoryOption {
  id: string;
  name: string;
  color: string | null;
}

interface WorkspaceManagerProps {
  initialWorkspaces: Workspace[];
  categories: WorkspaceCategoryOption[];
}

function createWorkspaceId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `ws-${crypto.randomUUID()}`;
  }
  return `ws-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * 多页面工作区管理（借鉴 Homarr / Dashy 的多页面布局）
 *
 * 每个页面勾选若干分类（含「未分类」），首页顶部会显示页面标签。
 */
export function WorkspaceManager({
  initialWorkspaces,
  categories,
}: WorkspaceManagerProps) {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>(initialWorkspaces);
  const [saved, setSaved] = useState<Workspace[]>(initialWorkspaces);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<FormMessage | null>(null);

  const isDirty = JSON.stringify(workspaces) !== JSON.stringify(saved);

  const updateWorkspace = (id: string, patch: Partial<Workspace>) => {
    setWorkspaces((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
    setMessage(null);
  };

  const toggleCategory = (workspaceId: string, categoryId: string) => {
    setWorkspaces((prev) =>
      prev.map((item) => {
        if (item.id !== workspaceId) return item;
        const exists = item.categoryIds.includes(categoryId);
        return {
          ...item,
          categoryIds: exists
            ? item.categoryIds.filter((value) => value !== categoryId)
            : [...item.categoryIds, categoryId],
        };
      }),
    );
    setMessage(null);
  };

  const handleAdd = () => {
    if (workspaces.length >= WORKSPACE_MAX) {
      setMessage({ type: 'error', text: `最多创建 ${WORKSPACE_MAX} 个页面` });
      return;
    }
    setWorkspaces((prev) => [
      ...prev,
      {
        id: createWorkspaceId(),
        name: `页面 ${prev.length + 1}`,
        categoryIds: [],
      },
    ]);
    setMessage(null);
  };

  const handleDelete = (id: string) => {
    setWorkspaces((prev) => prev.filter((item) => item.id !== id));
    setMessage(null);
  };

  const handleSave = async () => {
    const cleaned = workspaces.map((item) => ({
      ...item,
      name: item.name.trim(),
    }));
    if (cleaned.some((item) => !item.name)) {
      setMessage({ type: 'error', text: '页面名称不能为空' });
      return;
    }
    if (cleaned.some((item) => item.categoryIds.length === 0)) {
      setMessage({ type: 'error', text: '每个页面至少选择一个分类' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      await preferencesApi.update('workspaces', cleaned);
      setWorkspaces(cleaned);
      setSaved(cleaned);
      setMessage({ type: 'success', text: '页面已保存' });
      router.refresh();
    } catch (error) {
      setMessage({
        type: 'error',
        text:
          error instanceof ApiError && error.isNetworkError
            ? '网络错误，页面未保存'
            : '页面保存失败',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsSection
      title="页面"
      description="按分类把导航拆成多个页面标签，首页顶部切换"
      actions={
        <Button
          label="新建页面"
          variant="primary"
          size="sm"
          icon={<Plus size={14} />}
          isDisabled={workspaces.length >= WORKSPACE_MAX}
          onClick={handleAdd}
        />
      }
    >
      <VStack gap={4}>
        {workspaces.length === 0 ? (
          <div className="rounded-panel border border-dashed border-border px-4 py-8 text-center">
            <Text size="sm" color="secondary">
              还没有自定义页面，当前首页显示全部分类。
            </Text>
            <Text size="xsm" color="secondary" className="mt-1">
              点击「新建页面」开始拆分，例如：媒体、运维、工作。
            </Text>
          </div>
        ) : (
          workspaces.map((workspace, index) => (
            <div
              key={workspace.id}
              className="rounded-panel border border-border bg-surface/40 p-4"
            >
              <VStack gap={3}>
                <HStack gap={2} align="center">
                  <span className="flex size-6 flex-none items-center justify-center rounded-full bg-accent/10 text-xs font-semibold text-accent">
                    {index + 1}
                  </span>
                  <input
                    value={workspace.name}
                    onChange={(e) =>
                      updateWorkspace(workspace.id, {
                        name: e.target.value.slice(0, WORKSPACE_NAME_MAX),
                      })
                    }
                    maxLength={WORKSPACE_NAME_MAX}
                    aria-label={`页面 ${index + 1} 名称`}
                    placeholder="页面名称"
                    className="min-w-0 flex-1 rounded-control border border-border bg-surface px-3 py-1.5 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  />
                  <IconButton
                    label={`删除页面 ${workspace.name || index + 1}`}
                    icon={<Trash2 size={14} className="text-error" />}
                    variant="ghost"
                    size="sm"
                    tooltip="删除页面"
                    onClick={() => handleDelete(workspace.id)}
                  />
                </HStack>

                <div className="flex flex-wrap gap-2">
                  {categories.map((category) => {
                    const checked = workspace.categoryIds.includes(category.id);
                    return (
                      <label
                        key={category.id}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                          checked
                            ? 'border-accent/60 bg-accent/10 text-accent'
                            : 'border-border bg-surface text-secondary hover:border-accent/40'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleCategory(workspace.id, category.id)
                          }
                          className="sr-only"
                        />
                        <span
                          aria-hidden
                          className="size-2 rounded-full"
                          style={{
                            backgroundColor:
                              category.color || 'var(--color-accent)',
                          }}
                        />
                        {category.name}
                      </label>
                    );
                  })}
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      workspace.categoryIds.includes(WORKSPACE_UNCLASSIFIED_ID)
                        ? 'border-accent/60 bg-accent/10 text-accent'
                        : 'border-border bg-surface text-secondary hover:border-accent/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={workspace.categoryIds.includes(
                        WORKSPACE_UNCLASSIFIED_ID,
                      )}
                      onChange={() =>
                        toggleCategory(workspace.id, WORKSPACE_UNCLASSIFIED_ID)
                      }
                      className="sr-only"
                    />
                    未分类
                  </label>
                </div>
              </VStack>
            </div>
          ))
        )}

        <FormSaveBar
          message={message}
          isDirty={isDirty}
          saving={saving}
          onReset={() => {
            setWorkspaces(saved);
            setMessage(null);
          }}
          onSave={() => void handleSave()}
        />
      </VStack>
    </SettingsSection>
  );
}
