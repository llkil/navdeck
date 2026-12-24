import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import { widgetInstanceUpdateSchema } from '@/lib/validation';
import type { WidgetKey } from '@/types';

export const dynamic = 'force-dynamic';

/**
 * Widget 实例单条 API
 *
 * - PATCH: 更新 { size?, order?, x?, y? }
 * - DELETE: 删除实例（关联的 DateItem 级联删除）
 */
export const PATCH = withAuth(async (_session, req, ctx) => {
  const [{ id }, body] = await Promise.all([ctx.params, req.json()]);
  const parsed = validateBody(widgetInstanceUpdateSchema, body);
  if (!parsed.ok) return parsed.response;
  const { size, order, x, y, w, h, fontScale } = parsed.data;

  const existing = await prisma.widgetInstance.findUnique({
    where: { id },
    select: { id: true, size: true, w: true, h: true },
  });
  if (!existing) {
    return NextResponse.json({ error: '实例不存在' }, { status: 404 });
  }

  // 尺寸档位预设与自定义四角缩放互斥：点 S/M/L 预设时清空自定义宽高；
  // 拖动四角时按「新宽高（未传则沿用旧值/预设）」推导语义档位，供内容组件切密度
  const presetW = existing.size === 'L' ? 2 : 1;
  const presetH = existing.size === 'S' ? 2 : 4;
  const effectiveW = w ?? existing.w ?? presetW;
  const effectiveH = h ?? existing.h ?? presetH;
  const derivedSize =
    w !== undefined || h !== undefined
      ? effectiveH <= 3
        ? 'S'
        : effectiveW >= 2
          ? 'L'
          : 'M'
      : undefined;

  const updated = await prisma.widgetInstance.update({
    where: { id },
    data: {
      ...(size !== undefined && { size, w: null, h: null }),
      ...(derivedSize !== undefined && { size: derivedSize }),
      ...(order !== undefined && { order }),
      ...(x !== undefined && { x }),
      ...(y !== undefined && { y }),
      ...(w !== undefined && { w }),
      ...(h !== undefined && { h }),
      ...(fontScale !== undefined && { fontScale }),
    },
  });

  return NextResponse.json({
    id: updated.id,
    widgetKey: updated.widgetKey as WidgetKey,
    order: updated.order,
    size: updated.size as 'S' | 'M' | 'L',
    x: updated.x,
    y: updated.y,
    w: updated.w,
    h: updated.h,
    fontScale: updated.fontScale,
  });
});

export const DELETE = withAuth(async (_session, _req, ctx) => {
  const { id } = await ctx.params;
  const existing = await prisma.widgetInstance.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: '实例不存在' }, { status: 404 });
  }
  // DateItem 通过 onDelete: Cascade 自动级联删除
  await prisma.widgetInstance.delete({ where: { id } });
  return NextResponse.json({ success: true });
});
