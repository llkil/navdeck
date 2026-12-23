'use client';

import { useState } from 'react';
import { CARD_LATENCY_EVENT } from '@/components/layout/card-view-events';
import { SwitchSettingRow } from '@/components/settings/SwitchSettingRow';
import { preferencesApi } from '@/services';

interface CardLatencySettingProps {
  initialEnabled: boolean;
}

/** 卡片延迟徽章显隐设置（设置 → 外观 / 外观快捷面板共用） */
export function CardLatencySetting({
  initialEnabled,
}: CardLatencySettingProps) {
  const [enabled, setEnabled] = useState(initialEnabled);

  const handleChange = async (checked: boolean) => {
    const prev = enabled;
    setEnabled(checked);
    window.dispatchEvent(
      new CustomEvent(CARD_LATENCY_EVENT, { detail: checked }),
    );
    try {
      await preferencesApi.update('cardLatency', checked);
    } catch {
      setEnabled(prev);
      window.dispatchEvent(
        new CustomEvent(CARD_LATENCY_EVENT, { detail: prev }),
      );
    }
  };

  return (
    <SwitchSettingRow
      label="探测延迟"
      description="在线卡片右下角显示探测耗时（毫秒），便于判断访问速度"
      switchLabel="显示卡片探测延迟"
      checked={enabled}
      onChange={handleChange}
    />
  );
}