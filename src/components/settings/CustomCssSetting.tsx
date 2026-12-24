'use client';

import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { CUSTOM_CSS_MAX, escapeCustomCssForStyleTag } from '@/lib/custom-css';
import { ApiError } from '@/lib/request/ApiError';
import { preferencesApi } from '@/services';

interface CustomCssSettingProps {
  initialCss: string;
}

/**
 * 自定义 CSS（借鉴 Dashy 的 Custom CSS）
 *
 * 保存后写入全站 <head> 的 #navdeck-custom-css，并即时更新当前页面样式。
 */
export function CustomCssSetting({ initialCss }: CustomCssSettingProps) {
  const router = useRouter();
  const [css, setCss] = useState(initialCss);
  const [savedCss, setSavedCss] = useState(initialCss);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isDirty = css.trim() !== savedCss.trim();

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    const next = css.trim();
    try {
      await preferencesApi.update('customCss', next);
      setCss(next);
      setSavedCss(next);
      // 即时预览：更新/创建 style 标签，避免等整页刷新
      let style = document.getElementById('navdeck-custom-css');
      if (next) {
        if (!style) {
          style = document.createElement('style');
          style.id = 'navdeck-custom-css';
          document.head.appendChild(style);
        }
        style.textContent = escapeCustomCssForStyleTag(next);
      } else {
        style?.remove();
      }
      setMsg({ type: 'success', text: '已保存并应用' });
      router.refresh();
    } catch (error) {
      setMsg({
        type: 'error',
        text:
          error instanceof ApiError && error.isNetworkError
            ? '网络错误，未保存'
            : '保存失败',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsSection
      title="自定义 CSS"
      description="高级美化：覆盖全站样式，留空则关闭"
    >
      <VStack gap={3}>
        <textarea
          value={css}
          onChange={(e) => setCss(e.target.value.slice(0, CUSTOM_CSS_MAX))}
          maxLength={CUSTOM_CSS_MAX}
          rows={8}
          spellCheck={false}
          placeholder={
            '.card-style-shell { ... }\n:root { --color-accent: #...; }'
          }
          aria-label="自定义 CSS 代码"
          className="w-full resize-y rounded-control border border-border bg-surface px-3 py-2 font-mono text-xs leading-5 text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
        />
        <HStack gap={3} justify="between" align="center">
          <Text size="xsm" color="secondary">
            {css.length}/{CUSTOM_CSS_MAX} 字符 · 保存后全站生效
          </Text>
          <HStack gap={2}>
            <Button
              label="撤销"
              variant="ghost"
              size="sm"
              isDisabled={!isDirty || saving}
              onClick={() => {
                setCss(savedCss);
                setMsg(null);
              }}
            />
            <Button
              label={saving ? '保存中…' : '保存并应用'}
              variant="primary"
              size="sm"
              isLoading={saving}
              isDisabled={!isDirty || saving}
              onClick={() => void handleSave()}
            />
          </HStack>
        </HStack>
        {msg && (
          <Text
            size="sm"
            className={msg.type === 'success' ? 'text-success' : 'text-error'}
          >
            {msg.text}
          </Text>
        )}
      </VStack>
    </SettingsSection>
  );
}
