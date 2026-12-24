'use client';

import { useState } from 'react';
import { QUICK_ACCESS_EVENT } from '@/components/layout/card-view-events';
import { SwitchSettingRow } from '@/components/settings/SwitchSettingRow';
import { preferencesApi } from '@/services';

interface QuickAccessSettingProps {
  initialEnabled: boolean;
}

/** 首页最近打开 / 最常使用快捷访问条开关 */
export function QuickAccessSetting({
  initialEnabled,
}: QuickAccessSettingProps) {
  const [enabled, setEnabled] = useState(initialEnabled);

  const handleChange = async (checked: boolean) => {
    const prev = enabled;
    setEnabled(checked);
    window.dispatchEvent(
      new CustomEvent(QUICK_ACCESS_EVENT, { detail: checked }),
    );
    try {
      await preferencesApi.update('quickAccessEnabled', checked);
    } catch {
      setEnabled(prev);
      window.dispatchEvent(
        new CustomEvent(QUICK_ACCESS_EVENT, { detail: prev }),
      );
    }
  };

  return (
    <SwitchSettingRow
      label="快捷访问"
      description="记录卡片点击，在首页展示「最近打开」与「最常使用」快捷条（仅存本机）"
      switchLabel="显示快捷访问条"
      checked={enabled}
      onChange={handleChange}
    />
  );
}
