import type { CardLabelTonePreference } from '@/types';

/**
 * 快捷方式（卡片）名称颜色偏好归一化。
 * - auto：根据名称下方背景的实际明暗自动选白字 / 深字
 * - white：白字 + 深色描边阴影（明暗背景都清晰，默认）
 * - dark：深色字 + 浅色描边阴影
 */
export function normalizeCardLabelTone(
  value: unknown,
): CardLabelTonePreference {
  return value === 'auto' || value === 'white' || value === 'dark'
    ? value
    : 'white';
}

export type CardLabelTone = 'white' | 'dark';

/** 采样画布尺寸（足够判断亮度，又几乎不占内存） */
const SAMPLE_W = 160;
const SAMPLE_H = 90;

interface BackgroundSample {
  /** RGBA 像素（160×90，已按 bg-cover 居中裁切到视口比例） */
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  /** 遮罩叠色：亮色主题压白 / 暗色主题压黑 */
  scrimWhite: boolean;
  scrimAlpha: number;
}

let sample: BackgroundSample | null = null;
let sourceUrl: string | null = null;
let loadToken = 0;
const listeners = new Set<() => void>();

function notify() {
  for (const cb of listeners) cb();
}

/** 订阅「背景采样已就绪 / 变化」，卡片名称据此重新判定黑白 */
export function subscribeCardLabelTone(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/**
 * 告诉采样器当前主页背景图与遮罩：由 BackgroundLayer 调用。
 * 壁纸与页面背景一致，采用 bg-cover bg-center 铺满整个视口，
 * 因此这里把图片按同样方式裁切到 16:9 的小画布，再按标签在视口中的
 * 相对位置取对应像素的平均亮度。
 */
export function setCardLabelBackground(opts: {
  imageUrl: string | null;
  scrimAlpha: number;
  theme: 'light' | 'dark';
}) {
  const scrimWhite = opts.theme !== 'dark';
  const scrimAlpha = Math.min(0.8, Math.max(0, opts.scrimAlpha));
  if (!opts.imageUrl) {
    sourceUrl = null;
    sample = null;
    loadToken += 1;
    notify();
    return;
  }
  if (opts.imageUrl === sourceUrl && sample) {
    sample.scrimWhite = scrimWhite;
    sample.scrimAlpha = scrimAlpha;
    notify();
    return;
  }
  sourceUrl = opts.imageUrl;
  const token = ++loadToken;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    if (token !== loadToken) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = SAMPLE_W;
      canvas.height = SAMPLE_H;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx || !img.naturalWidth || !img.naturalHeight) {
        sample = null;
        notify();
        return;
      }
      const scale = Math.max(
        SAMPLE_W / img.naturalWidth,
        SAMPLE_H / img.naturalHeight,
      );
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (SAMPLE_W - dw) / 2, (SAMPLE_H - dh) / 2, dw, dh);
      const data = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
      sample = {
        pixels: data,
        width: SAMPLE_W,
        height: SAMPLE_H,
        scrimWhite,
        scrimAlpha,
      };
      notify();
    } catch {
      // 画布被跨域污染等情况：退回按主题明暗判断
      sample = null;
      notify();
    }
  };
  img.onerror = () => {
    if (token !== loadToken) return;
    sample = null;
    notify();
  };
  img.src = opts.imageUrl;
}

/** sRGB 相对亮度（WCAG 定义，0 黑 – 1 白） */
export function relativeLuminance(r: number, g: number, b: number): number {
  const lin = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * 文字色调阈值：白字与深字对比度相等点约在相对亮度 0.22，
 * 略偏保守取 0.25——背景稍亮就切深字，保证可读性。
 */
export const CARD_LABEL_LUMINANCE_THRESHOLD = 0.25;

/**
 * 计算某块矩形区域（视口坐标，CSS px）下的背景平均亮度，
 * 返回文字应该用白色还是深色。
 */
export function sampleCardLabelTone(rect: {
  left: number;
  top: number;
  width: number;
  height: number;
}): CardLabelTone {
  const doc = typeof document !== 'undefined' ? document : null;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 0;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 0;
  if (!sample || vw <= 0 || vh <= 0) {
    // 无壁纸（纯色/动态氛围背景）：亮色主题用深字，暗色主题用白字
    return doc?.documentElement.dataset.theme === 'dark' ? 'white' : 'dark';
  }
  const { pixels, width, height, scrimWhite, scrimAlpha } = sample;
  const pad = 4;
  const x0 = Math.max(0, rect.left - pad);
  const y0 = Math.max(0, rect.top - pad);
  const x1 = Math.min(vw, rect.left + rect.width + pad);
  const y1 = Math.min(vh, rect.top + rect.height + pad);
  if (x1 <= x0 || y1 <= y0) return 'white';
  const sx0 = Math.floor((x0 / vw) * width);
  const sx1 = Math.max(sx0 + 1, Math.ceil((x1 / vw) * width));
  const sy0 = Math.floor((y0 / vh) * height);
  const sy1 = Math.max(sy0 + 1, Math.ceil((y1 / vh) * height));
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let y = sy0; y < sy1 && y < height; y++) {
    for (let x = sx0; x < sx1 && x < width; x++) {
      const idx = (y * width + x) * 4;
      r += pixels[idx];
      g += pixels[idx + 1];
      b += pixels[idx + 2];
      count += 1;
    }
  }
  if (count === 0) return 'white';
  const overlay = scrimWhite ? 255 : 0;
  const mix = (channel: number) =>
    (channel / count) * (1 - scrimAlpha) + overlay * scrimAlpha;
  const lum = relativeLuminance(mix(r), mix(g), mix(b));
  return lum < CARD_LABEL_LUMINANCE_THRESHOLD ? 'white' : 'dark';
}
