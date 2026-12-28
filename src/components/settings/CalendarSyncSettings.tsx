'use client';

import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { HStack } from '@astryxdesign/core/HStack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  type FormMessage,
  FormSaveBar,
} from '@/components/settings/FormSaveBar';
import { SettingsSection } from '@/components/settings/SettingsSection';
import type {
  CalendarRuntimeData,
  CalendarSyncSettings as CalendarSyncSettingsType,
  CalendarSyncStatus,
} from '@/lib/calendar-types';
import { ApiError } from '@/lib/request/ApiError';
import { request } from '@/lib/request/request';

interface CalendarSyncSettingsProps {
  initialSettings: CalendarSyncSettingsType;
  initialStatus: CalendarSyncStatus;
}

interface CalendarSyncResponse {
  holiday?: { ok: boolean; message: string };
  vacation?: { ok: boolean; message: string };
  data: CalendarRuntimeData;
}

function formatTime(iso?: string): string {
  if (!iso) return '尚未执行';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '尚未执行';
  return date.toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour12: false,
  });
}

export function CalendarSyncSettings({
  initialSettings,
  initialStatus,
}: CalendarSyncSettingsProps) {
  const [settings, setSettings] = useState(initialSettings);
  const [savedSettings, setSavedSettings] = useState(initialSettings);
  const [status, setStatus] = useState(initialStatus);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState<'holiday' | 'vacation' | null>(null);
  const [message, setMessage] = useState<FormMessage | null>(null);

  const isDirty = useMemo(
    () =>
      settings.holidayAutoUpdate !== savedSettings.holidayAutoUpdate ||
      settings.vacationAutoUpdate !== savedSettings.vacationAutoUpdate ||
      settings.tavilyApiKey !== savedSettings.tavilyApiKey,
    [settings, savedSettings],
  );

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const result = await request<{
        settings: CalendarSyncSettingsType;
        status: CalendarSyncStatus;
      }>('/api/calendar/config', {
        method: 'PATCH',
        body: settings,
      });
      setSettings(result.settings);
      setSavedSettings(result.settings);
      setStatus(result.status);
      setMessage({ type: 'success', text: '日历自动更新设置已保存' });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof ApiError ? error.message : '保存失败',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async (target: 'holiday' | 'vacation') => {
    setSyncing(target);
    setMessage(null);
    try {
      const result = await request<CalendarSyncResponse>('/api/calendar/sync', {
        method: 'POST',
        body: { target },
      });
      setStatus(result.data.status);
      window.dispatchEvent(new Event('navdeck:calendar-updated'));
      const part = target === 'holiday' ? result.holiday : result.vacation;
      const ok = part?.ok ?? false;
      setMessage({
        type: ok ? 'success' : 'error',
        text:
          part?.message ??
          (target === 'holiday'
            ? '法定节假日更新完成'
            : '寒暑假/春秋假检查完成'),
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof ApiError ? error.message : '更新失败',
      });
    } finally {
      setSyncing(null);
    }
  };

  return (
    <SettingsSection
      title="日历数据自动更新"
      description="法定节假日自动同步；东营寒暑假/春秋假每月 10 日、20 日搜索更新"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSave();
        }}
      >
        <VStack gap={5}>
          <FormLayout>
            <Switch
              label="自动更新法定节假日"
              value={settings.holidayAutoUpdate}
              onChange={(value) =>
                setSettings((prev) => ({
                  ...prev,
                  holidayAutoUpdate: value,
                }))
              }
              isDisabled={saving || syncing !== null}
              description="每天检查 holiday-cn 的当前年度和下一年度安排，失败时回退内置数据"
              labelPosition="start"
              labelSpacing="spread"
              width="100%"
            />
            <Switch
              label="自动搜索东营寒暑假/春秋假"
              value={settings.vacationAutoUpdate}
              onChange={(value) =>
                setSettings((prev) => ({
                  ...prev,
                  vacationAutoUpdate: value,
                }))
              }
              isDisabled={saving || syncing !== null}
              description="每月 10 日、20 日通过 Tavily 搜索东营市教育局通知，有新安排自动添加，没有则跳过"
              labelPosition="start"
              labelSpacing="spread"
              width="100%"
            />
            <TextInput
              label="Tavily API Key"
              description="用于搜索东营市教育局寒暑假/春秋假通知，保存在 NavDeck 本地配置"
              type="password"
              value={settings.tavilyApiKey}
              onChange={(value) =>
                setSettings((prev) => ({ ...prev, tavilyApiKey: value }))
              }
              width="100%"
              placeholder="tvly-..."
              isDisabled={saving || syncing !== null}
              hasClear
            />
          </FormLayout>

          <VStack gap={1}>
            <Text size="sm">
              法定节假日：{status.holidayMessage ?? '尚未执行'}（上次检查：
              {formatTime(status.holidayLastAttemptAt)}）
            </Text>
            <Text size="sm">
              寒暑假/春秋假：{status.vacationMessage ?? '尚未执行'}（上次检查：
              {formatTime(status.vacationLastAttemptAt)}）
            </Text>
            {status.vacationSourceUrl && (
              <Text size="xsm" color="secondary">
                最近来源：
                <a
                  href={status.vacationSourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  {status.vacationSourceUrl}
                </a>
              </Text>
            )}
          </VStack>

          <HStack gap={2} wrap="wrap">
            <Button
              label={syncing === 'holiday' ? '更新中…' : '立即更新法定节假日'}
              variant="secondary"
              size="sm"
              type="button"
              isLoading={syncing === 'holiday'}
              isDisabled={saving || syncing !== null}
              onClick={() => void handleSync('holiday')}
              icon={<RefreshCw size={14} strokeWidth={1.5} />}
            />
            <Button
              label={
                syncing === 'vacation' ? '搜索中…' : '立即搜索寒暑假/春秋假'
              }
              variant="secondary"
              size="sm"
              type="button"
              isLoading={syncing === 'vacation'}
              isDisabled={saving || syncing !== null}
              onClick={() => void handleSync('vacation')}
              icon={<RefreshCw size={14} strokeWidth={1.5} />}
            />
          </HStack>

          <FormSaveBar
            message={message}
            isDirty={isDirty}
            saving={saving}
            onReset={() => {
              setSettings(savedSettings);
              setMessage(null);
            }}
          />
        </VStack>
      </form>
    </SettingsSection>
  );
}
