import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** DELETE /api/users/:id：删除指定账号（不能删除当前登录账号或最后一个账号） */
export const DELETE = withAuth(async (session, _req, ctx) => {
  const { id } = await ctx.params;
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: '账号不存在' }, { status: 404 });
  }
  if (target.id === session.user?.id) {
    return NextResponse.json(
      { error: '不能删除当前正在使用的账号' },
      { status: 400 },
    );
  }
  const total = await prisma.user.count();
  if (total <= 1) {
    return NextResponse.json(
      { error: '至少需要保留一个登录账号' },
      { status: 400 },
    );
  }
  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ success: true });
});