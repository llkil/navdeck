import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import { probeUrlsDetailed, resolveAutoUrl } from '@/lib/network';
import { getUserPreference } from '@/lib/preferences';
import type { CardStatus, CardStatusResult, NetworkMode } from '@/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * 卡片状态灯批量探测
 *
 * - GET: 并发探测所有卡片，返回 CardStatusResult[]
 * - 探测 URL 根据 networkMode 选择：
 *   - internal: 只探测 internalUrl
 *   - external: 只探测 externalUrl
 *   - auto: 同时探测两个，外网优先
 */
export const GET = withAuth(async () => {
  const cards = await prisma.card.findMany({
    select: { id: true, internalUrl: true, externalUrl: true },
  });

  if (cards.length === 0) {
    return NextResponse.json({ items: [] satisfies CardStatusResult[] });
  }

  const mode = await getUserPreference<NetworkMode>('networkMode', 'auto');

  // 构建探测任务列表
  type ProbeTask = {
    cardId: string;
    kind: 'internal' | 'external';
    url: string;
  };
  const tasks: ProbeTask[] = [];
  for (const card of cards) {
    if (mode === 'internal') {
      tasks.push({ cardId: card.id, kind: 'internal', url: card.internalUrl });
    } else if (mode === 'external') {
      tasks.push({ cardId: card.id, kind: 'external', url: card.externalUrl });
    } else {
      // auto: 探测两个
      tasks.push({ cardId: card.id, kind: 'internal', url: card.internalUrl });
      tasks.push({ cardId: card.id, kind: 'external', url: card.externalUrl });
    }
  }

  // 相同 URL 只探测一次（内外网地址相同时避免翻倍请求）
  const urls = [...new Set(tasks.map((t) => t.url))];
  const probeResults = await probeUrlsDetailed(urls, {
    timeoutMs: 3000,
    concurrency: 6,
  });
  const resultByUrl = new Map(urls.map((u, i) => [u, probeResults[i]]));

  // 按 cardId 聚合（保留耗时，用于卡片延迟徽章）
  const byCard = new Map<
    string,
    {
      internal?: { ok: boolean; latencyMs: number | null };
      external?: { ok: boolean; latencyMs: number | null };
    }
  >();
  tasks.forEach((task) => {
    const entry = byCard.get(task.cardId) ?? {};
    entry[task.kind] = resultByUrl.get(task.url) ?? {
      ok: false,
      latencyMs: null,
    };
    byCard.set(task.cardId, entry);
  });

  // 决定每个卡片最终状态与对应耗时
  const items: CardStatusResult[] = cards.map((card) => {
    const probes = byCard.get(card.id) ?? {};
    let status: CardStatus;
    let latencyMs: number | null = null;

    if (mode === 'internal') {
      status = probes.internal?.ok ? 'online' : 'offline';
      latencyMs = status === 'online' ? (probes.internal?.latencyMs ?? null) : null;
    } else if (mode === 'external') {
      status = probes.external?.ok ? 'online' : 'offline';
      latencyMs = status === 'online' ? (probes.external?.latencyMs ?? null) : null;
    } else {
      // auto: 任一可达即 online，取实际解析出来源 URL 的耗时
      const resolved = resolveAutoUrl(card, {
        internal: probes.internal?.ok ?? false,
        external: probes.external?.ok ?? false,
      });
      const chosen =
        resolved.source === 'external' ? probes.external : probes.internal;
      status = chosen?.ok ? 'online' : 'offline';
      latencyMs = status === 'online' ? (chosen?.latencyMs ?? null) : null;
    }

    return { id: card.id, status, latencyMs };
  });

  return NextResponse.json({ items });
});
