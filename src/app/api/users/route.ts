import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import { userCreateSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** GET /api/users：列出全部登录账号（不返回密码哈希） */
export const GET = withAuth(async (session) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, username: true, createdAt: true },
  });
  return NextResponse.json({
    items: users.map((u) => ({
      id: u.id,
      username: u.username,
      createdAt: u.createdAt.toISOString(),
      isCurrent: u.id === session.user?.id,
    })),
  });
});

/** POST /api/users：新增一个可登录账号，共用同一份导航数据 */
export const POST = withAuth(async (_session, req) => {
  const body = await req.json();
  const parsed = validateBody(userCreateSchema, body);
  if (!parsed.ok) return parsed.response;
  const { username, password } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { username } });
  if (exists) {
    return NextResponse.json(
      { error: '用户名已存在', fieldErrors: { username: ['用户名已存在'] } },
      { status: 409 },
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { username, passwordHash },
    select: { id: true, username: true, createdAt: true },
  });
  return NextResponse.json(
    {
      id: user.id,
      username: user.username,
      createdAt: user.createdAt.toISOString(),
      isCurrent: false,
    },
    { status: 201 },
  );
});