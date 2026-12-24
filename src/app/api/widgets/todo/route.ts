import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import { getUserPreference, setUserPreference } from '@/lib/preferences';
import type { TodoItem } from '@/types';

export const dynamic = 'force-dynamic';

const TODO_MAX = 80;

const todoItemSchema = z.object({
  id: z.string().trim().min(1).max(64),
  text: z.string().trim().min(1).max(200),
  done: z.boolean(),
  createdAt: z.string().min(1),
});

const todoUpdateSchema = z.object({
  instanceId: z.string().trim().min(1).max(64),
  items: z.array(todoItemSchema).max(TODO_MAX),
});

const prefKey = (instanceId: string) => `widget-todo:${instanceId}`;

async function assertTodoInstance(instanceId: string): Promise<boolean> {
  const instance = await prisma.widgetInstance.findUnique({
    where: { id: instanceId },
  });
  return instance?.widgetKey === 'todo';
}

function normalizeItems(raw: unknown): TodoItem[] {
  const parsed = z.array(todoItemSchema).max(TODO_MAX).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export const GET = withAuth(async (_session, req) => {
  const instanceId = new URL(req.url).searchParams.get('instanceId')?.trim();
  if (!instanceId) {
    return NextResponse.json({ error: '缺少 instanceId' }, { status: 400 });
  }
  if (!(await assertTodoInstance(instanceId))) {
    return NextResponse.json({ error: '待办挂件不存在' }, { status: 404 });
  }
  const raw = await getUserPreference<unknown>(prefKey(instanceId), []);
  return NextResponse.json(
    { items: normalizeItems(raw) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
});

export const POST = withAuth(async (_session, req) => {
  const body = await req.json().catch(() => null);
  const parsed = todoUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: '待办内容不合法' }, { status: 400 });
  }
  const { instanceId, items } = parsed.data;
  if (!(await assertTodoInstance(instanceId))) {
    return NextResponse.json({ error: '待办挂件不存在' }, { status: 404 });
  }
  await setUserPreference(prefKey(instanceId), items);
  return NextResponse.json({ success: true, items });
});