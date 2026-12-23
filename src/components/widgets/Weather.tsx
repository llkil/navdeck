'use client';

import { Card } from '@astryxdesign/core/Card';
import { Dialog } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { MapPin, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { WIDGET_CONFIG_OPEN_EVENT } from '@/components/widgets/widget-events';
import { DIALOG_WIDTH } from '@/lib/design-tokens';
import { request } from '@/lib/request/request';
import type { WeatherData } from '@/lib/weather';
import type { WidgetSize } from '@/types';

interface WeatherResponse {
  config: { city: string };
  weather: WeatherData | null;
  error: string | null;
}

interface WeatherProps {
  instanceId: string;
  size?: WidgetSize;
  inEditMode?: boolean;
}

/** 天气 widget（Open-Meteo，无需 API Key；点击卡片可改城市） */
export function Weather({
  instanceId,
  size = 'M',
  inEditMode = false,
}: WeatherProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [cityInput, setCityInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const key = `/api/widgets/weather?instanceId=${encodeURIComponent(instanceId)}`;
  const { data, error, isLoading, mutate } = useSWR<WeatherResponse>(
    key,
    (url) => request<WeatherResponse>(url),
    { refreshInterval: 10 * 60 * 1000, revalidateOnFocus: true },
  );

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ instanceId?: string }>).detail;
      if (detail?.instanceId === instanceId) {
        setCityInput(data?.config?.city ?? '东营');
        setFormError(null);
        setConfigOpen(true);
      }
    };
    window.addEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
    return () => window.removeEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
  }, [instanceId, data?.config?.city]);

  const openConfig = () => {
    if (inEditMode) return;
    setCityInput(data?.config?.city ?? '东营');
    setFormError(null);
    setConfigOpen(true);
  };

  const handleSave = async () => {
    const city = cityInput.trim();
    if (!city) {
      setFormError('请填写城市名');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await request('/api/widgets/weather', {
        method: 'PUT',
        body: { instanceId, city },
      });
      await mutate();
      setConfigOpen(false);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const weather = data?.weather;
  const compact = size === 'S';
  const errorText = error?.message || data?.error;

  return (
    <Card
      className="widget-surface relative h-full cursor-pointer select-none transition-colors hover:border-accent/40 active:opacity-95"
      elevation="none"
      padding={compact ? 3 : 4}
      onClick={openConfig}
    >
      <Dialog
        isOpen={configOpen}
        onOpenChange={setConfigOpen}
        width={DIALOG_WIDTH.sm}
        purpose="form"
        aria-label="设置天气城市"
      >
        <VStack gap={3}>
          <VStack gap={0.5}>
            <Text as="h2">设置天气城市</Text>
            <Text size="sm" color="secondary">
              输入中文城市名（如：东营、北京、上海），保存后自动刷新。
            </Text>
          </VStack>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">城市</span>
            <input
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSave();
              }}
              placeholder="例如：东营"
              maxLength={40}
              className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </label>
          {formError && (
            <Text size="sm" className="text-error">
              {formError}
            </Text>
          )}
          <HStack gap={2} justify="end">
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="rounded-control border border-border px-3 py-1.5 text-sm text-secondary transition-colors hover:bg-muted/40"
            >
              取消
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="rounded-control bg-accent px-3 py-1.5 text-sm font-medium text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? '保存中…' : '保存'}
            </button>
          </HStack>
        </VStack>
      </Dialog>

      <HStack justify="between" align="center" className="h-full min-w-0 gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <HStack gap={1} align="center" className="min-w-0">
            <MapPin size={12} className="flex-none text-tertiary" />
            <span className="truncate text-xs font-medium text-secondary">
              {weather?.city ?? data?.config?.city ?? '天气'}
            </span>
            {!isLoading && weather && (
              <span className="truncate text-xs text-tertiary">
                · {weather.label}
              </span>
            )}
          </HStack>

          {isLoading && !weather ? (
            <span className="text-sm text-tertiary">加载中…</span>
          ) : weather ? (
            <>
              <div className="flex items-baseline gap-1.5">
                <span
                  aria-hidden="true"
                  className={compact ? 'text-2xl' : 'text-3xl'}
                >
                  {weather.icon}
                </span>
                <span
                  className={`font-semibold leading-none text-primary ${
                    compact ? 'text-2xl' : 'text-3xl'
                  }`}
                >
                  {weather.temperature}°
                </span>
              </div>
              {!compact && (
                <span className="truncate text-xs text-tertiary">
                  {weather.high}° / {weather.low}° · 体感 {weather.apparentTemperature}°
                  {size === 'L' &&
                    ` · 湿度 ${weather.humidity}% · 风速 ${weather.windSpeed} km/h`}
                </span>
              )}
            </>
          ) : (
            <span className="line-clamp-2 text-xs text-error">
              {errorText ?? '天气暂不可用'}
            </span>
          )}
        </div>

        <div className="flex flex-none flex-col items-end gap-1">
          {!compact && weather && (
            <span className="text-[10px] text-tertiary">
              {weather.high}° / {weather.low}°
            </span>
          )}
          <button
            type="button"
            aria-label="刷新天气"
            title="刷新天气"
            className="rounded-control p-1.5 text-tertiary transition-colors hover:bg-overlay-hover hover:text-primary"
            onClick={(e) => {
              e.stopPropagation();
              void mutate();
            }}
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </HStack>
    </Card>
  );
}