import { NextResponse } from 'next/server';
import { validateBody, withAuth } from '@/lib/api';
import { prisma } from '@/lib/db';
import {
  fetchLuckyWafSnapshot,
  type LuckyWafConfig,
  luckyAdminUrl,
  normalizeLuckyWafBaseUrl,
} from '@/lib/lucky-waf';
import { getUserPreference, setUserPreference } from '@/lib/preferences';
import { luckyWafWidgetConfigSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function configKey(instanceId: string) {
  return `widgetConfig:lucky-waf:${instanceId}`;
}

/** GET /api/widgets/lucky-waf?instanceId=xxx：读取 Lucky 登录日志与 Coraza WAF 攻击日志 */
export const GET = withAuth(async (_session, req) => {
  const instanceId =
    new URL(req.url).searchParams.get('instanceId')?.trim() ?? '';
  if (!instanceId) {
    return NextResponse.json({ error: '缺少 instanceId' }, { status: 400 });
  }
  const instance = await prisma.widgetInstance.findUnique({
    where: { id: instanceId },
    select: { widgetKey: true },
  });
  if (instance?.widgetKey !== 'lucky-waf') {
    return NextResponse.json(
      { error: 'Lucky WAF 实例不存在' },
      { status: 404 },
    );
  }

  const config = await getUserPreference<LuckyWafConfig | null>(
    configKey(instanceId),
    null,
  );
  if (!config?.url || !config.username || !config.password) {
    return NextResponse.json({
      configured: false,
      config: { url: '', username: '', hasPassword: false, vpnCidrs: '' },
      data: null,
      error: null,
    });
  }

  const baseConfig = {
    url: luckyAdminUrl(config.url),
    username: config.username,
    hasPassword: true,
    vpnCidrs: config.vpnCidrs ?? '',
  };
  try {
    const data = await fetchLuckyWafSnapshot(config);
    return NextResponse.json({
      configured: true,
      config: baseConfig,
      data,
      error: null,
    });
  } catch (error) {
    return NextResponse.json({
      configured: true,
      config: baseConfig,
      data: null,
      error:
        error instanceof Error
          ? error.message
          : 'Lucky 日志读取失败，请检查后台地址与账号密码',
    });
  }
});

/** PUT /api/widgets/lucky-waf：保存 Lucky 后台地址、账号与密码，保存前先验证登录 */
export const PUT = withAuth(async (_session, req) => {
  const body = await req.json();
  const parsed = validateBody(luckyWafWidgetConfigSchema, body);
  if (!parsed.ok) return parsed.response;
  const { instanceId, url, username, password, vpnCidrs } = parsed.data;

  const instance = await prisma.widgetInstance.findUnique({
    where: { id: instanceId },
    select: { widgetKey: true },
  });
  if (instance?.widgetKey !== 'lucky-waf') {
    return NextResponse.json(
      { error: 'Lucky WAF 实例不存在' },
      { status: 404 },
    );
  }

  const existing = await getUserPreference<LuckyWafConfig | null>(
    configKey(instanceId),
    null,
  );
  const providedPassword = password ?? '';
  const effectivePassword = providedPassword || existing?.password || '';
  if (!effectivePassword) {
    return NextResponse.json(
      {
        error: '请填写 Lucky 管理员密码',
        fieldErrors: { password: ['请填写 Lucky 管理员密码'] },
      },
      { status: 400 },
    );
  }

  let normalizedUrl: string;
  try {
    normalizedUrl = normalizeLuckyWafBaseUrl(url);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Lucky 后台地址无效' },
      { status: 400 },
    );
  }

  const nextConfig: LuckyWafConfig = {
    url: normalizedUrl,
    username: username.trim(),
    password: effectivePassword,
    vpnCidrs: (vpnCidrs ?? existing?.vpnCidrs ?? '').trim(),
  };

  try {
    await fetchLuckyWafSnapshot(nextConfig);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : '验证 Lucky 登录失败，请检查地址、账号与密码',
      },
      { status: 400 },
    );
  }

  await setUserPreference(configKey(instanceId), nextConfig);
  return NextResponse.json({ success: true });
});
