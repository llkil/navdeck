'use client';

import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Slider } from '@astryxdesign/core/Slider';
import { HStack, StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useRef, useState } from 'react';
import { useSWRConfig } from 'swr';
import { CardStyleSetting } from '@/components/settings/CardStyleSetting';
import { AccentThemeSetting } from '@/components/settings/AccentThemeSetting';
import { FontFamilySetting } from '@/components/settings/FontFamilySetting';
import { NumericFontSetting } from '@/components/settings/NumericFontSetting';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { useTheme } from '@/hooks/useTheme';
import { cardIconScaleOf } from '@/lib/card-icon-size';
import { ApiError } from '@/lib/request/ApiError';
import { preferencesApi } from '@/services';
import {
  ACCENT_THEME_DEFAULT,
  type AccentThemePreference,
  CARD_ICON_SIZE_DEFAULT,
  CARD_ICON_SIZE_MAX,
  CARD_ICON_SIZE_MIN,
  CARD_ICON_SIZE_STEP,
  type CardIconSizePreference,
  CARD_LABEL_TONE_DEFAULT,
  type CardLabelTonePreference,
  CARD_STYLE_DEFAULT,
  type CardStyle,
  FONT_FAMILY_DEFAULT,
  type FontFamilyPreference,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  FONT_SIZE_STEP,
  type FontSizePreference,
  NUMERIC_FONT_DEFAULT,
  type NumericFontPreference,
  type ThemeMode,
} from '@/types';

/**
 * 外观设置
 *
 * - 主题模式：视觉化预览瓦片，点击即时保存
 * - 字体大小：滑杆预览 + 数字输入，提交时保存
 */
interface ThemeFormProps {
  /** 分区标题（默认「外观」；快捷面板内传入别的标题避免与面板头重复） */
  title?: string;
  initialFontSize: FontSizePreference;
  /** 快捷方式图标大小（px，SSR 初始值） */
  initialCardIconSize?: CardIconSizePreference;
  /** 快捷方式名称颜色（SSR 初始值） */
  initialCardLabelTone?: CardLabelTonePreference;
  /** 卡片风格（SSR 初始值） */
  initialCardStyle?: CardStyle;
  /** 界面字体风格（SSR 初始值） */
  initialFontFamily?: FontFamilyPreference;
  /** 挂件数字字体（SSR 初始值） */
  initialNumericFont?: NumericFontPreference;
  /** 主题强调色（SSR 初始值） */
  initialAccentTheme?: AccentThemePreference;
  /** 外观卡片内的附加设置行（如可达状态开关），渲染在卡片风格之后 */
  children?: React.ReactNode;
}

const FONT_SIZE_MARKS = [
  { value: FONT_SIZE_MIN },
  { value: 100 },
  { value: 125 },
  { value: FONT_SIZE_MAX },
];

const CARD_ICON_SIZE_MARKS = [
  { value: CARD_ICON_SIZE_MIN },
  { value: CARD_ICON_SIZE_DEFAULT },
  { value: 100 },
  { value: CARD_ICON_SIZE_MAX },
];

const CARD_LABEL_TONE_OPTIONS: {
  value: CardLabelTonePreference;
  label: string;
}[] = [
  { value: 'white', label: '白色（推荐）' },
  { value: 'auto', label: '自适应背景' },
  { value: 'dark', label: '深色' },
];

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: '明亮' },
  { value: 'dark', label: '暗黑' },
  { value: 'system', label: '跟随系统' },
];

export function ThemeForm({
  title = '外观',
  initialFontSize,
  initialCardIconSize = CARD_ICON_SIZE_DEFAULT,
  initialCardLabelTone = CARD_LABEL_TONE_DEFAULT,
  initialCardStyle = CARD_STYLE_DEFAULT,
  initialFontFamily = FONT_FAMILY_DEFAULT,
  initialNumericFont = NUMERIC_FONT_DEFAULT,
  initialAccentTheme = ACCENT_THEME_DEFAULT,
  children,
}: ThemeFormProps) {
  const { mode, setMode } = useTheme();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [fontSize, setFontSize] = useState(initialFontSize);
  const savedFontSizeRef = useRef(initialFontSize);
  const [cardIconSize, setCardIconSize] = useState(initialCardIconSize);
  const savedCardIconSizeRef = useRef(initialCardIconSize);
  const [cardLabelTone, setCardLabelTone] =
    useState<CardLabelTonePreference>(initialCardLabelTone);
  const savedCardLabelToneRef = useRef(initialCardLabelTone);
  const { mutate } = useSWRConfig();

  const savePreference = async (save: () => Promise<void>) => {
    setSaving(true);
    setMsg(null);

    try {
      await save();
      setMsg({ type: 'success', text: '已保存' });
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError) {
        setMsg({ type: 'error', text: '网络错误' });
      } else {
        setMsg({ type: 'error', text: '保存失败' });
      }
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (newMode: ThemeMode) => {
    setMode(newMode);
    void savePreference(() => preferencesApi.update('theme', newMode));
  };

  const applyFontSize = (value: number) => {
    setFontSize(value);
    document.documentElement.style.fontSize = `${value}%`;
  };

  const handleFontSizePreview = (value: number | [number, number]) => {
    if (typeof value === 'number') applyFontSize(value);
  };

  const handleFontSizeCommit = async (value: number) => {
    const previousSize = savedFontSizeRef.current;
    if (value === previousSize) {
      applyFontSize(value);
      return;
    }

    savedFontSizeRef.current = value;
    applyFontSize(value);
    const isSaved = await savePreference(async () => {
      await preferencesApi.update('fontSize', value);
      await mutate(preferencesApi.getKey);
    });

    if (!isSaved) {
      savedFontSizeRef.current = previousSize;
      applyFontSize(previousSize);
    }
  };

  // 快捷方式图标大小：滑杆实时预览（写根节点 CSS 变量，全站卡片即时缩放）
  const applyCardIconSize = (value: number) => {
    setCardIconSize(value);
    document.documentElement.style.setProperty(
      '--card-tile-size',
      `${value}px`,
    );
    document.documentElement.style.setProperty(
      '--card-icon-scale',
      `${cardIconScaleOf(value)}`,
    );
  };

  const handleCardIconSizePreview = (value: number | [number, number]) => {
    if (typeof value === 'number') applyCardIconSize(value);
  };

  const handleCardIconSizeCommit = async (value: number) => {
    const previousSize = savedCardIconSizeRef.current;
    if (value === previousSize) {
      applyCardIconSize(value);
      return;
    }

    savedCardIconSizeRef.current = value;
    applyCardIconSize(value);
    const isSaved = await savePreference(async () => {
      await preferencesApi.update('cardIconSize', value);
      await mutate(preferencesApi.getKey);
    });

    if (!isSaved) {
      savedCardIconSizeRef.current = previousSize;
      applyCardIconSize(previousSize);
    }
  };

  // 快捷方式名称颜色：立即预览（写根节点 data 属性），再保存偏好
  const applyCardLabelTone = (value: CardLabelTonePreference) => {
    setCardLabelTone(value);
    document.documentElement.dataset.cardLabelTone = value;
    window.dispatchEvent(new Event('navdeck-card-label-tone-change'));
  };
  const handleCardLabelToneChange = async (value: CardLabelTonePreference) => {
    if (value === savedCardLabelToneRef.current) {
      applyCardLabelTone(value);
      return;
    }
    const previous = savedCardLabelToneRef.current;
    savedCardLabelToneRef.current = value;
    applyCardLabelTone(value);
    const isSaved = await savePreference(async () => {
      await preferencesApi.update('cardLabelTone', value);
      await mutate(preferencesApi.getKey);
    });
    if (!isSaved) {
      savedCardLabelToneRef.current = previous;
      applyCardLabelTone(previous);
    }
  };

  return (
    <SettingsSection
      title={title}
      description="选择主题模式、界面字体、字号、快捷方式图标大小与卡片显示方式"
    >
      <VStack gap={5}>
        {/* 主题模式：视觉化预览瓦片 */}
        <VStack gap={2}>
          <Text size="sm" weight="medium">
            外观模式
          </Text>
          <div
            role="radiogroup"
            aria-label="外观模式"
            className="grid grid-cols-3 gap-2"
          >
            {THEME_OPTIONS.map((option) => (
              <ThemeModeTile
                key={option.value}
                mode={option.value}
                label={option.label}
                isSelected={mode === option.value}
                onSelect={() => handleChange(option.value)}
              />
            ))}
          </div>
        </VStack>

        {/* 字体大小 */}
        <VStack gap={2}>
          <Text size="sm" weight="medium">
            字体大小
          </Text>
          <Text type="supporting" textWrap="pretty">
            拖动滑杆快速预览，或输入精确百分比；范围 90%–150%。
          </Text>
          <HStack gap={4} width="100%" align="center">
            <StackItem size="fill">
              <Slider
                label="字体大小"
                isLabelHidden
                value={fontSize}
                onChange={handleFontSizePreview}
                onChangeEnd={handleFontSizeCommit}
                min={FONT_SIZE_MIN}
                max={FONT_SIZE_MAX}
                step={FONT_SIZE_STEP}
                marks={FONT_SIZE_MARKS}
                formatValue={(value) => `${value}%`}
                valueDisplay="none"
                width="100%"
              />
            </StackItem>
            <StackItem size="static">
              <NumberInput
                label="字体大小百分比"
                isLabelHidden
                value={fontSize}
                onChange={handleFontSizeCommit}
                min={FONT_SIZE_MIN}
                max={FONT_SIZE_MAX}
                step={FONT_SIZE_STEP}
                units="%"
                isIntegerOnly
                isWheelEnabled={false}
                size="md"
                width={112}
              />
            </StackItem>
          </HStack>
        </VStack>

        {/* 快捷方式图标大小：无级调节（1px 步进），对所有分类与以后新增的卡片统一生效 */}
        <VStack gap={2}>
          <Text size="sm" weight="medium">
            快捷方式图标大小
          </Text>
          <Text type="supporting" textWrap="pretty">
            拖动滑杆无级调节首页快捷方式图标的尺寸，实时预览并自动保存；对已有分类和以后新增的项目图标统一生效。范围{' '}
            {CARD_ICON_SIZE_MIN}–{CARD_ICON_SIZE_MAX}px。
          </Text>
          <HStack gap={4} width="100%" align="center">
            <StackItem size="fill">
              <Slider
                label="快捷方式图标大小"
                isLabelHidden
                value={cardIconSize}
                onChange={handleCardIconSizePreview}
                onChangeEnd={handleCardIconSizeCommit}
                min={CARD_ICON_SIZE_MIN}
                max={CARD_ICON_SIZE_MAX}
                step={CARD_ICON_SIZE_STEP}
                marks={CARD_ICON_SIZE_MARKS}
                formatValue={(value) => `${value}px`}
                valueDisplay="none"
                width="100%"
              />
            </StackItem>
            <StackItem size="static">
              <NumberInput
                label="快捷方式图标大小（像素）"
                isLabelHidden
                value={cardIconSize}
                onChange={handleCardIconSizeCommit}
                min={CARD_ICON_SIZE_MIN}
                max={CARD_ICON_SIZE_MAX}
                step={CARD_ICON_SIZE_STEP}
                units="px"
                isIntegerOnly
                isWheelEnabled={false}
                size="md"
                width={112}
              />
            </StackItem>
          </HStack>
        </VStack>

        {/* 快捷方式名称颜色：默认白字 + 深色描边（明暗壁纸都清晰），也可按背景亮度自适应 */}
        <VStack gap={2}>
          <Text size="sm" weight="medium">
            快捷方式名称颜色
          </Text>
          <Text type="supporting" textWrap="pretty">
            白色会加一层深色描边与光晕，在亮色和暗色壁纸上都清楚；选「自适应背景」后，每个名称会按它所处位置的壁纸明暗自动切换白字或深色。点击即时保存，对所有分类和以后新增的快捷方式统一生效。
          </Text>
          <div
            role="group"
            aria-label="快捷方式名称颜色"
            className="flex gap-1 rounded-control bg-muted/50 p-1"
          >
            {CARD_LABEL_TONE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={cardLabelTone === option.value}
                onClick={() => void handleCardLabelToneChange(option.value)}
                className={`flex-1 rounded-control px-2 py-2 text-sm transition-colors ${
                  cardLabelTone === option.value
                    ? 'bg-surface font-semibold text-primary shadow-sm'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </VStack>

        <FontFamilySetting initialFont={initialFontFamily} />

        <NumericFontSetting initialFont={initialNumericFont} />

        <AccentThemeSetting initialValue={initialAccentTheme} />

        <CardStyleSetting initialStyle={initialCardStyle} />

        {children}

        <HStack gap={2} align="center">
          {saving && (
            <Text size="sm" color="secondary">
              保存中…
            </Text>
          )}
          {msg && (
            <Text
              size="sm"
              className={msg.type === 'success' ? 'text-success' : 'text-error'}
            >
              {msg.text}
            </Text>
          )}
        </HStack>
      </VStack>
    </SettingsSection>
  );
}

interface ThemeModeTileProps {
  mode: ThemeMode;
  label: string;
  isSelected: boolean;
  onSelect: () => void;
}

/**
 * 主题模式预览瓦片
 *
 * 纯 CSS 迷你界面示意：顶栏 + 内容行。
 * 预览需要脱离当前主题固定表达亮/暗，故使用中性色而非语义 token。
 */
function ThemeModeTile({
  mode,
  label,
  isSelected,
  onSelect,
}: ThemeModeTileProps) {
  return (
    <label
      className={`group flex flex-col gap-1.5 rounded-panel border-2 p-1.5 text-left transition-[border-color,box-shadow] cursor-pointer ${
        isSelected
          ? 'border-accent ring-2 ring-accent/30'
          : 'border-border hover:border-accent/50'
      }`}
    >
      <span className="flex h-14 w-full overflow-hidden rounded-control border border-border">
        {(mode === 'light' || mode === 'system') && (
          <MiniWindowScheme dark={false} />
        )}
        {(mode === 'dark' || mode === 'system') && (
          <MiniWindowScheme dark={true} />
        )}
      </span>
      <Text
        size="sm"
        weight={isSelected ? 'medium' : 'normal'}
        className="px-0.5"
      >
        {label}
      </Text>
      <input
        type="radio"
        name="theme-mode"
        value={mode}
        checked={isSelected}
        onChange={onSelect}
        className="sr-only"
        aria-label={label}
      />
    </label>
  );
}

/** 迷你窗口示意（亮/暗各半用于「跟随系统」） */
function MiniWindowScheme({ dark }: { dark: boolean }) {
  const bg = dark ? 'bg-neutral-800' : 'bg-neutral-100';
  const bar = dark ? 'bg-neutral-700' : 'bg-neutral-300';
  const line = dark ? 'bg-neutral-600' : 'bg-neutral-400';
  return (
    <span className={`flex-1 ${bg} p-1.5 flex flex-col gap-1`} aria-hidden>
      <span className={`h-1 w-1/3 rounded-full ${bar}`} />
      <span className={`h-1 w-2/3 rounded-full ${line}`} />
      <span className={`h-1 w-1/2 rounded-full ${line}`} />
    </span>
  );
}
