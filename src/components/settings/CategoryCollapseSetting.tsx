'use client';

import { useState } from 'react';
import { CATEGORY_COLLAPSE_EVENT } from '@/components/layout/card-view-events';
import { SwitchSettingRow } from '@/components/settings/SwitchSettingRow';
import { preferencesApi } from '@/services';

interface CategoryCollapseSettingProps {
  initialEnabled: boolean;
}

/** 首页分类折叠按钮开关（设置 → 外观 / 外观快捷面板共用） */
export function CategoryCollapseSetting({
  initialEnabled,
}: CategoryCollapseSettingProps) {
  const [enabled, setEnabled] = useState(initialEnabled);

  const handleChange = async (checked: boolean) => {
    const prev = enabled;
    setEnabled(checked);
    window.dispatchEvent(
      new CustomEvent(CATEGORY_COLLAPSE_EVENT, { detail: checked }),
    );
    try {
      await preferencesApi.update('categoryCollapsible', checked);
    } catch {
      setEnabled(prev);
      window.dispatchEvent(
        new CustomEvent(CATEGORY_COLLAPSE_EVENT, { detail: prev }),
      );
    }
  };

  return (
    <SwitchSettingRow
      label="分类折叠"
      description="分类标题前显示折叠按钮，点击收起/展开卡片，并记住折叠状态"
      switchLabel="显示分类折叠按钮"
      checked={enabled}
      onChange={handleChange}
    />
  );
}
