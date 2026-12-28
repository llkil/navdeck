'use client';

import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { HStack } from '@astryxdesign/core/HStack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
import { detectClientIpLocation } from '@/lib/client-ip-location';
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
  const [detectedCity, setDetectedCity] = useState('');

  useEffect(() => {
    let cancelled = false;
    void detectClientIpLocation().then(async (location) => {
      if (cancelled || !location?.city) return;
      setDetectedCity(location.city);
      try {
        await request('/api/calendar/location', {
          method: 'POST',
          body: { city: location.city },
        });
      } catch {
        // 归属地上报失败不影响设置页展示
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isDirty = useMemo(
    () =>
      settings.holidayAutoUpdate !== savedSettings.holidayAutoUpdate ||
      settings.vacationAutoUpdate !== savedSettings.vacationAutoUpdate ||
      settings.tavilyApiKey !== savedSettings.tavilyApiKey ||
      settings.locationMode !== savedSettings.locationMode ||
      settings.location !== savedSettings.location,
    [settings, savedSettings],
  );

  const currentCity =
    settings.locationMode === 'manual'
      ? settings.location.trim()
      : detectedCity || status.vacationLocation || '';

  const handleSave = async () => {
    if (settings.locationMode === 'manual' && !settings.location.trim()) {
      setMessage({ type: 'error', text: '请填写寒暑假归属地城市' });
      return;
    }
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
      const locationChanged =
        result.settings.locationMode !== savedSettings.locationMode ||
        result.settings.location !== savedSettings.location;
      setSettings(result.settings);
      setSavedSettings(result.settings);
      setStatus(result.status);
      setMessage({
        type: 'success',
        text: locationChanged
          ? '设置已保存；归属地已变更，请点击「立即搜索寒暑假/春秋假」刷新数据'
          : '日历自动更新设置已保存',
      });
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
      description="法定节假日自动同步；按当前归属地搜索寒暑假/春秋假，每月 10 日、20 日更新"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSave();
        }}
      >
        <VStack gap={5}>
          <VStack gap={2}>
            <Text size="sm" className="font-medium">
              寒暑假/春秋假归属地
            </Text>
            <fieldset
              className="m-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0"
              aria-label="归属地方式"
            >
              <button
                type="button"
                aria-pressed={settings.locationMode === 'auto'}
                onClick={() => {
                  setSettings((prev) => ({
                    ...prev,
                    locationMode: 'auto',
                  }));
                  setMessage(null);
                }}
                disabled={saving || syncing !== null}
                className={`flex flex-col items-start gap-0.5 rounded-control border px-3 py-2 text-left transition-colors disabled:opacity-50 ${
                  settings.locationMode === 'auto'
                    ? 'border-accent bg-accent/10 text-primary'
                    : 'border-border text-secondary hover:bg-muted/40'
                }`}
              >
                <span className="text-sm font-medium">自动归属地</span>
                <span className="text-[11px] text-tertiary">
                  按当前访问 IP 识别
                </span>
              </button>
              <button
                type="button"
                aria-pressed={settings.locationMode === 'manual'}
                onClick={() => {
                  setSettings((prev) => ({
                    ...prev,
                    locationMode: 'manual',
                  }));
                  setMessage(null);
                }}
                disabled={saving || syncing !== null}
                className={`flex flex-col items-start gap-0.5 rounded-control border px-3 py-2 text-left transition-colors disabled:opacity-50 ${
                  settings.locationMode === 'manual'
                    ? 'border-accent bg-accent/10 text-primary'
                    : 'border-border text-secondary hover:bg-muted/40'
                }`}
              >
                <span className="text-sm font-medium">手动指定城市</span>
                <span className="text-[11px] text-tertiary">
                  自定义假期归属地
                </span>
              </button>
            </fieldset>
            {settings.locationMode === 'manual' ? (
              <TextInput
                label="城市"
                description="例如：东营、北京、上海"
                value={settings.location}
                onChange={(value) =>
                  setSettings((prev) => ({ ...prev, location: value }))
                }
                width="100%"
                placeholder="请输入城市名"
                isDisabled={saving || syncing !== null}
                hasClear
              />
            ) : (
              <div className="rounded-control border border-border/70 bg-muted/30 px-3 py-2 text-xs text-secondary">
                当前归属地：
                <span className="font-medium text-primary">
                  {currentCity || '打开页面后自动识别'}
                </span>
              </div>
            )}
          </VStack>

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
              label="自动搜索寒暑假/春秋假"
              value={settings.vacationAutoUpdate}
              onChange={(value) =>
                setSettings((prev) => ({
                  ...prev,
                  vacationAutoUpdate: value,
                }))
              }
              isDisabled={saving || syncing !== null}
              description={`每月 10 日、20 日通过 Tavily 搜索当前归属地（${currentCity || '自动识别'}）中小学放假通知，有新安排自动添加，没有则跳过`}
              labelPosition="start"
              labelSpacing="spread"
              width="100%"
            />
            <TextInput
              label="Tavily API Key"
              description="用于搜索当前归属地教育局寒暑假/春秋假通知，保存在 NavDeck 本地配置"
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
              寒暑假/春秋假：{status.vacationMessage ?? '尚未执行'}
              {status.vacationLocation
                ? `（归属地：${status.vacationLocation}）`
                : ''}
              （上次检查：{formatTime(status.vacationLastAttemptAt)}）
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
