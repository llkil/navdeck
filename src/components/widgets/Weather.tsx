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
import { detectClientIpLocation } from '@/lib/client-ip-location';
import { DIALOG_WIDTH } from '@/lib/design-tokens';
import { request } from '@/lib/request/request';
import type { WeatherData } from '@/lib/weather';
import type { WidgetSize } from '@/types';

interface WeatherResponse {
  config: {
    mode?: 'auto' | 'manual';
    city: string;
    resolvedCity?: string;
  };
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
  const [modeInput, setModeInput] = useState<'auto' | 'manual'>('auto');
  const [cityInput, setCityInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const key = `/api/widgets/weather?instanceId=${encodeURIComponent(instanceId)}`;
  const { data, error, isLoading, mutate } = useSWR<WeatherResponse>(
    key,
    async (url) => {
      // 自动定位：先由浏览器获取访问者当前出口 IP 的归属地（NAS 可能走代理），
      // 再把城市/坐标带给服务端取天气；手动城市模式下服务端会忽略这些参数
      try {
        const ipLoc = await detectClientIpLocation();
        if (ipLoc) {
          const q = new URLSearchParams({ instanceId });
          q.set('clientCity', ipLoc.city);
          if (typeof ipLoc.latitude === 'number') {
            q.set('clientLat', String(ipLoc.latitude));
          }
          if (typeof ipLoc.longitude === 'number') {
            q.set('clientLon', String(ipLoc.longitude));
          }
          return request<WeatherResponse>(
            `/api/widgets/weather?${q.toString()}`,
          );
        }
      } catch {}
      return request<WeatherResponse>(url);
    },
    { refreshInterval: 10 * 60 * 1000, revalidateOnFocus: true },
  );

  const configMode = data?.config?.mode ?? 'auto';

  const resetForm = () => {
    setModeInput(data?.config?.mode ?? 'auto');
    setCityInput(
      data?.config?.mode === 'manual' ? (data.config.city ?? '') : '',
    );
    setFormError(null);
  };

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ instanceId?: string }>).detail;
      if (detail?.instanceId === instanceId) {
        setModeInput(data?.config?.mode ?? 'auto');
        setCityInput(
          data?.config?.mode === 'manual' ? (data.config.city ?? '') : '',
        );
        setFormError(null);
        setConfigOpen(true);
      }
    };
    window.addEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
    return () => window.removeEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
  }, [instanceId, data?.config?.mode, data?.config?.city]);

  const openConfig = () => {
    if (inEditMode) return;
    resetForm();
    setConfigOpen(true);
  };

  const handleSave = async () => {
    const city = cityInput.trim();
    if (modeInput === 'manual' && !city) {
      setFormError('请填写城市名');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await request('/api/widgets/weather', {
        method: 'PUT',
        body:
          modeInput === 'manual'
            ? { instanceId, mode: 'manual', city }
            : { instanceId, mode: 'auto' },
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
  const displayCity =
    weather?.city ||
    data?.config?.city ||
    (configMode === 'auto' ? '当前位置' : '天气');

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
        aria-label="设置天气定位"
      >
        <VStack gap={3}>
          <VStack gap={0.5}>
            <Text as="h2">天气地点</Text>
            <Text size="sm" color="secondary">
              默认按当前出口 IP
              自动识别城市；也可以手动填写其他城市，保存后立即刷新。
            </Text>
          </VStack>
          <fieldset
            className="m-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0"
            aria-label="定位方式"
          >
            <button
              type="button"
              aria-pressed={modeInput === 'auto'}
              onClick={() => {
                setModeInput('auto');
                setFormError(null);
              }}
              className={`flex flex-col items-start gap-0.5 rounded-control border px-3 py-2 text-left transition-colors ${
                modeInput === 'auto'
                  ? 'border-accent bg-accent/10 text-primary'
                  : 'border-border text-secondary hover:bg-muted/40'
              }`}
            >
              <span className="text-sm font-medium">自动定位</span>
              <span className="text-[11px] text-tertiary">按当前 IP 识别</span>
            </button>
            <button
              type="button"
              aria-pressed={modeInput === 'manual'}
              onClick={() => {
                setModeInput('manual');
                setFormError(null);
              }}
              className={`flex flex-col items-start gap-0.5 rounded-control border px-3 py-2 text-left transition-colors ${
                modeInput === 'manual'
                  ? 'border-accent bg-accent/10 text-primary'
                  : 'border-border text-secondary hover:bg-muted/40'
              }`}
            >
              <span className="text-sm font-medium">自定义城市</span>
              <span className="text-[11px] text-tertiary">手动指定地点</span>
            </button>
          </fieldset>
          {modeInput === 'manual' ? (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-secondary">城市</span>
              <input
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSave();
                }}
                placeholder="例如：东营、北京、上海"
                maxLength={40}
                autoFocus
                className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </label>
          ) : (
            <div className="rounded-control border border-border/70 bg-muted/30 px-3 py-2 text-xs text-secondary">
              当前出口 IP 定位结果：
              <span className="font-medium text-primary">
                {data?.config?.mode === 'auto' && data.config.city
                  ? data.config.city
                  : weather?.city || '刷新后自动识别'}
              </span>
            </div>
          )}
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
            <span
              className="truncate text-xs font-medium text-secondary"
              title={
                configMode === 'auto'
                  ? '按当前出口 IP 自动定位，点击可切换为自定义城市'
                  : '手动设置的城市，点击可修改'
              }
            >
              {displayCity}
            </span>
            {configMode === 'auto' && (
              <span className="flex-none rounded-full border border-border px-1.5 py-px text-[9px] leading-none text-tertiary">
                IP
              </span>
            )}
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
                  {weather.high}° / {weather.low}° · 体感{' '}
                  {weather.apparentTemperature}°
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
