import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import { probeUrlDetailed, resolveAutoUrl } from '@/lib/network';
import { getUserPreference } from '@/lib/preferences';
import type { CardStatus, CardStatusResult, NetworkMode } from '@/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 10;

/**
 * 单卡片状态探测（点击卡片时触发）
 *
 * - GET /api/cards/[id]/status: 探测单个卡片，返回最新状态
 */
export const GET = withAuth(async (_session, _req, ctx) => {
  const { id } = await ctx.params;
  const card = await prisma.card.findUnique({
    where: { id },
    select: { id: true, internalUrl: true, externalUrl: true },
  });

  if (!card) {
    return NextResponse.json({ error: '卡片不存在' }, { status: 404 });
  }

  const mode = await getUserPreference<NetworkMode>('networkMode', 'auto');

  let status: CardStatus;
  let latencyMs: number | null = null;

  if (mode === 'internal') {
    const probe = await probeUrlDetailed(card.internalUrl, 3000);
    status = probe.ok ? 'online' : 'offline';
    latencyMs = probe.ok ? probe.latencyMs : null;
  } else if (mode === 'external') {
    const probe = await probeUrlDetailed(card.externalUrl, 3000);
    status = probe.ok ? 'online' : 'offline';
    latencyMs = probe.ok ? probe.latencyMs : null;
  } else {
    // auto: 并行探测两个 URL
    const [internal, external] = await Promise.all([
      probeUrlDetailed(card.internalUrl, 3000),
      probeUrlDetailed(card.externalUrl, 3000),
    ]);
    const resolved = resolveAutoUrl(card, {
      internal: internal.ok,
      external: external.ok,
    });
    const chosen = resolved.source === 'external' ? external : internal;
    status = chosen.ok ? 'online' : 'offline';
    latencyMs = status === 'online' ? chosen.latencyMs : null;
  }

  const result: CardStatusResult = { id: card.id, status, latencyMs };
  return NextResponse.json(result);
});
