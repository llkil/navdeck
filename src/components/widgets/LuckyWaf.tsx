'use client';

import { Card } from '@astryxdesign/core/Card';
import { Dialog } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  Clock3,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import { WIDGET_CONFIG_OPEN_EVENT } from '@/components/widgets/widget-events';
import { DIALOG_WIDTH } from '@/lib/design-tokens';
import {
  classifyIp,
  getCachedIpRegion,
  resolvePublicIpRegion,
} from '@/lib/ip-location';
import {
  formatLuckyWafCategory,
  type LuckyLoginLog,
  type LuckyServiceLoginLog,
  type LuckyWafLog,
  type LuckyWafSnapshot,
  MAX_LOGIN_DISPLAY,
} from '@/lib/lucky-waf';
import { request } from '@/lib/request/request';
import type { WidgetSize } from '@/types';

interface LuckyWafResponse {
  configured: boolean;
  config: {
    url: string;
    username: string;
    hasPassword: boolean;
    vpnCidrs?: string;
  };
  data: LuckyWafSnapshot | null;
  error: string | null;
}

interface LuckyWafProps {
  instanceId: string;
  size?: WidgetSize;
  inEditMode?: boolean;
}

const INPUT_CLASS =
  'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 今天只显示时分，跨天补上日期 */
function formatLogTime(iso: string, timestampMs: number): string {
  const date = new Date(Number.isFinite(timestampMs) ? timestampMs : iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  return sameDay
    ? time
    : `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${time}`;
}

/** IP 归属标签：内网 / VPN 网段 / 外网（自动查国内省份城市或国外国家地区） */
function IpLocationTag({ ip, vpnCidrs }: { ip: string; vpnCidrs?: string }) {
  const classification = useMemo(
    () => classifyIp(ip, vpnCidrs ?? null),
    [ip, vpnCidrs],
  );
  const { kind, normalized } = classification;
  const [region, setRegion] = useState<string | null>(() =>
    kind === 'public' ? getCachedIpRegion(normalized) : null,
  );

  useEffect(() => {
    if (kind !== 'public') return;
    let cancelled = false;
    const cached = getCachedIpRegion(normalized);
    if (cached) {
      setRegion(cached);
      return;
    }
    void resolvePublicIpRegion(normalized).then((label) => {
      if (!cancelled && label) setRegion(label);
    });
    return () => {
      cancelled = true;
    };
  }, [kind, normalized]);

  if (kind === 'invalid' || !normalized) return null;

  const text = kind === 'public' ? (region ?? '外网') : classification.label;
  const tone =
    kind === 'vpn'
      ? 'bg-violet-500/10 text-violet-600'
      : kind === 'private'
        ? 'bg-slate-500/10 text-secondary'
        : 'bg-sky-500/10 text-sky-600';
  const fullTitle = `${normalized} · ${text}`;
  return (
    <span
      className={`flex-none rounded-[3px] px-1 py-px font-medium ${tone}`}
      style={{ fontSize: 'calc(0.66rem * var(--widget-fit-scale, 1))' }}
      title={fullTitle}
    >
      {text}
    </span>
  );
}

function WafRow({ item, vpnCidrs }: { item: LuckyWafLog; vpnCidrs?: string }) {
  const blocked = item.action === 'block' || item.statusCode === 403;
  const category = formatLuckyWafCategory(item.category);
  const service = item.host || item.ruleName || 'Coraza WAF';
  return (
    <li className="min-w-0 rounded-control px-1.5 py-1 transition-colors hover:bg-overlay-hover">
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={`flex-none rounded-[4px] px-1.5 py-px font-semibold ${
            blocked
              ? 'bg-rose-500/10 text-rose-600'
              : 'bg-amber-500/10 text-amber-600'
          }`}
          style={{ fontSize: 'calc(0.68rem * var(--widget-fit-scale, 1))' }}
        >
          {category}
        </span>
        <span
          className="min-w-0 flex-1 truncate font-semibold text-primary"
          style={{ fontSize: 'calc(0.80rem * var(--widget-fit-scale, 1))' }}
          title={`${service} · ${item.ruleName} · ${item.message}`}
        >
          {service}
        </span>
        <span
          className="flex-none tabular-nums text-tertiary"
          style={{ fontSize: 'calc(0.68rem * var(--widget-fit-scale, 1))' }}
        >
          {formatLogTime(item.time, item.timestampMs)}
        </span>
      </div>
      <div
        className="mt-0.5 flex min-w-0 items-center gap-1.5 text-secondary"
        style={{ fontSize: 'calc(0.72rem * var(--widget-fit-scale, 1))' }}
      >
        <span className="flex-none rounded-[3px] bg-muted px-1 font-semibold uppercase text-secondary">
          {item.method || 'REQ'}
        </span>
        <span className="min-w-0 flex-1 truncate" title={item.path}>
          {item.path}
        </span>
        <span className="flex-none tabular-nums text-tertiary">
          {item.clientIP}
        </span>
        <IpLocationTag ip={item.clientIP} vpnCidrs={vpnCidrs} />
      </div>
    </li>
  );
}

function LoginRow({
  item,
  vpnCidrs,
  serviceHost,
}: {
  item: LuckyLoginLog;
  vpnCidrs?: string;
  serviceHost?: string;
}) {
  return (
    <li className="min-w-0 rounded-control px-1.5 py-1 transition-colors hover:bg-overlay-hover">
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={`flex-none rounded-[4px] px-1.5 py-px font-semibold ${
            item.success
              ? 'bg-emerald-500/10 text-emerald-600'
              : 'bg-rose-500/10 text-rose-600'
          }`}
          style={{ fontSize: 'calc(0.68rem * var(--widget-fit-scale, 1))' }}
        >
          {item.success ? '登录成功' : '登录失败'}
        </span>
        <span
          className="min-w-0 flex-1 truncate font-semibold tabular-nums text-primary"
          style={{ fontSize: 'calc(0.80rem * var(--widget-fit-scale, 1))' }}
        >
          {item.ip}
        </span>
        <IpLocationTag ip={item.ip} vpnCidrs={vpnCidrs} />
        <span
          className="flex-none tabular-nums text-tertiary"
          style={{ fontSize: 'calc(0.68rem * var(--widget-fit-scale, 1))' }}
        >
          {formatLogTime(item.time, item.timestampMs)}
        </span>
      </div>
      <div
        className="mt-0.5 flex min-w-0 items-center gap-1.5 text-secondary"
        style={{ fontSize: 'calc(0.72rem * var(--widget-fit-scale, 1))' }}
      >
        <span
          className="flex-none rounded-[3px] bg-cyan-500/10 px-1 font-semibold text-cyan-700"
          title={serviceHost ? `Lucky 后台 ${serviceHost}` : 'Lucky 后台'}
        >
          Lucky 后台
        </span>
        <span
          className="min-w-0 flex-1 truncate"
          title={
            item.success && serviceHost
              ? `${serviceHost} · ${item.message}`
              : item.message
          }
        >
          {item.success && serviceHost ? serviceHost : item.message}
        </span>
      </div>
    </li>
  );
}

function ServiceLoginRow({
  item,
  vpnCidrs,
}: {
  item: LuckyServiceLoginLog;
  vpnCidrs?: string;
}) {
  return (
    <li className="min-w-0 rounded-control px-1.5 py-1 transition-colors hover:bg-overlay-hover">
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={`flex-none rounded-[4px] px-1.5 py-px font-semibold ${
            item.success
              ? 'bg-emerald-500/10 text-emerald-600'
              : 'bg-rose-500/10 text-rose-600'
          }`}
          style={{ fontSize: 'calc(0.68rem * var(--widget-fit-scale, 1))' }}
        >
          {item.success ? '登录成功' : '登录失败'}
        </span>
        <span
          className="min-w-0 flex-1 truncate font-semibold tabular-nums text-primary"
          style={{ fontSize: 'calc(0.80rem * var(--widget-fit-scale, 1))' }}
        >
          {item.ip}
        </span>
        <IpLocationTag ip={item.ip} vpnCidrs={vpnCidrs} />
        <span
          className="flex-none tabular-nums text-tertiary"
          style={{ fontSize: 'calc(0.68rem * var(--widget-fit-scale, 1))' }}
        >
          {formatLogTime(item.time, item.timestampMs)}
        </span>
      </div>
      <div
        className="mt-0.5 flex min-w-0 items-center gap-1.5 text-secondary"
        style={{ fontSize: 'calc(0.72rem * var(--widget-fit-scale, 1))' }}
      >
        <span
          className="max-w-[62%] flex-none truncate rounded-[3px] bg-cyan-500/10 px-1 font-semibold text-cyan-700"
          title={`${item.serviceName} · ${item.host}`}
        >
          {item.host}
        </span>
        <span
          className="min-w-0 flex-1 truncate"
          title={`${item.serviceName} · ${item.method} ${item.path} → ${item.statusCode ?? '-'}`}
        >
          {item.serviceName !== item.host ? `${item.serviceName} · ` : ''}
          {item.path}
        </span>
      </div>
    </li>
  );
}

/**
 * Lucky WAF 挂件
 *
 * 服务端用管理员账号登录 Lucky 后台读取日志中心：
 * - WAF 拦截：各反代规则 Coraza WAF 流中的结构化拦截记录（攻击类型 / 规则 / IP / 路径）
 * - 登录日志：Lucky 管理后台登录记录 + 各反代服务（如 tr.chrun.top:19630）登录记录
 */
export function LuckyWaf({ instanceId, size, inEditMode }: LuckyWafProps) {
  const compact = size === 'S';
  const [tab, setTab] = useState<'waf' | 'login'>('waf');
  const [configOpen, setConfigOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [vpnCidrsInput, setVpnCidrsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const key = `/api/widgets/lucky-waf?instanceId=${encodeURIComponent(instanceId)}`;
  const { data, error, isLoading, mutate } = useSWR<LuckyWafResponse>(
    key,
    (url) => request<LuckyWafResponse>(url),
    { refreshInterval: 60 * 1000, revalidateOnFocus: true },
  );

  const fillForm = useCallback(() => {
    setUrlInput(data?.config?.url ?? '');
    setUsernameInput(data?.config?.username ?? '');
    setPasswordInput('');
    setVpnCidrsInput(data?.config?.vpnCidrs ?? '');
    setFormError(null);
  }, [data?.config]);

  const openConfig = () => {
    if (inEditMode) return;
    fillForm();
    setConfigOpen(true);
  };

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ instanceId?: string }>).detail;
      if (detail?.instanceId === instanceId) {
        fillForm();
        setConfigOpen(true);
      }
    };
    window.addEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
    return () => window.removeEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
  }, [instanceId, fillForm]);

  const handleSave = async () => {
    const url = urlInput.trim();
    const username = usernameInput.trim();
    if (!url) {
      setFormError('请填写 Lucky 后台地址');
      return;
    }
    if (!username) {
      setFormError('请填写 Lucky 管理员账号');
      return;
    }
    if (!passwordInput && !data?.config?.hasPassword) {
      setFormError('请填写 Lucky 管理员密码');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await request('/api/widgets/lucky-waf', {
        method: 'PUT',
        body: {
          instanceId,
          url,
          username,
          vpnCidrs: vpnCidrsInput.trim(),
          ...(passwordInput ? { password: passwordInput } : {}),
        },
      });
      await mutate();
      setConfigOpen(false);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const adminUrl = data?.configured ? data.config.url : '';
  const handleCardClick = (event?: React.MouseEvent) => {
    if (inEditMode) return;
    const target = event?.target as HTMLElement | null | undefined;
    if (target?.closest?.('dialog')) return;
    if (adminUrl) {
      window.open(adminUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    openConfig();
  };

  const snapshot = data?.data ?? null;
  const wafLogs = snapshot?.wafLogs ?? [];
  const loginLogs = snapshot?.loginLogs ?? [];
  const serviceLoginLogs = snapshot?.serviceLoginLogs ?? [];
  const stats = snapshot?.stats;
  const loginTimeline = useMemo(() => {
    const items: Array<
      | { kind: 'admin'; ts: number; log: LuckyLoginLog }
      | { kind: 'service'; ts: number; log: LuckyServiceLoginLog }
    > = [
      ...loginLogs.map((log) => ({
        kind: 'admin' as const,
        ts: log.timestampMs,
        log,
      })),
      ...serviceLoginLogs.map((log) => ({
        kind: 'service' as const,
        ts: log.timestampMs,
        log,
      })),
    ];
    return items.sort((a, b) => b.ts - a.ts).slice(0, MAX_LOGIN_DISPLAY);
  }, [loginLogs, serviceLoginLogs]);
  const loginTotal = loginTimeline.length;
  const totalLoginFailed =
    (stats?.loginFailed ?? 0) + (stats?.serviceLoginFailed ?? 0);
  const errorText = error?.message || data?.error;
  const vpnCidrs = data?.config?.vpnCidrs ?? '';
  let serviceHost = '';
  if (adminUrl) {
    try {
      serviceHost = new URL(adminUrl).host;
    } catch {
      serviceHost = '';
    }
  }

  return (
    <Card
      className="widget-surface relative h-full cursor-pointer select-none transition-colors hover:border-accent/40 active:opacity-95"
      elevation="none"
      padding={compact ? 3 : 4}
      onClick={handleCardClick}
      aria-label={adminUrl ? `打开 Lucky 后台 ${adminUrl}` : undefined}
    >
      <Dialog
        isOpen={configOpen}
        onOpenChange={setConfigOpen}
        width={DIALOG_WIDTH.sm}
        purpose="form"
        aria-label="设置 Lucky WAF"
      >
        <VStack gap={3}>
          <VStack gap={0.5}>
            <Text as="h2">连接 Lucky 后台</Text>
            <Text size="sm" color="secondary">
              通过 Lucky 管理员账号登录读取日志中心：WAF 拦截记录来自 Coraza WAF
              各规则流（包含被攻击的服务域名）；登录日志包含 Lucky
              管理员后台登录记录，以及各反代服务（如
              tr.chrun.top:19630）的访问日志中识别出的登录记录——需要在 Lucky
              对应反代子规则里开启「访问日志」。账号密码只保存在本机 NavDeck
              数据库，用于服务端登录 Lucky。
            </Text>
          </VStack>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">
              Lucky 后台地址
            </span>
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://192.168.50.129:3601"
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">
              管理员账号
            </span>
            <input
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              autoComplete="off"
              placeholder="Lucky 后台登录账号"
              maxLength={64}
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">密码</span>
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              autoComplete="new-password"
              placeholder={
                data?.config?.hasPassword
                  ? '已保存（留空不修改）'
                  : 'Lucky 后台登录密码'
              }
              maxLength={200}
              className={INPUT_CLASS}
            />
            <span className="text-[11px] text-tertiary">
              保存时会先用该账号登录 Lucky
              验证，并读取一次日志确认连接正常；自签 HTTPS 证书可直接使用。
            </span>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">
              VPN 网段（可选）
            </span>
            <input
              value={vpnCidrsInput}
              onChange={(e) => setVpnCidrsInput(e.target.value)}
              autoComplete="off"
              placeholder="如 10.126.126.0/24，多个用逗号分隔"
              maxLength={500}
              className={INPUT_CLASS}
            />
            <span className="text-[11px] text-tertiary">
              日志中的 IP 会标注为内网 / VPN 网段 / 外网；默认已把
              100.64.0.0/10、10.8.0.0/24、10.6.0.0/24 视为 VPN 网段，其余
              10.x、172.16-31.x、192.168.x 视为内网，公网 IP
              自动查省份城市或国家地区。
            </span>
          </label>
          {formError && (
            <Text size="sm" className="text-error">
              {formError}
            </Text>
          )}
          <HStack gap={2} justify="end">
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="rounded-control border border-border px-3 py-1.5 text-sm text-secondary transition-colors hover:bg-muted/40"
            >
              取消
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="rounded-control bg-accent px-3 py-1.5 text-sm font-medium text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? '验证中…' : '保存'}
            </button>
          </HStack>
        </VStack>
      </Dialog>

      <div className="flex h-full min-w-0 flex-col gap-1.5">
        {/* 标题栏：标题 + 统计 + 刷新 / 打开后台 */}
        <div className="flex min-w-0 flex-none items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <ShieldAlert size={14} className="flex-none text-cyan-500" />
            <span
              className="truncate font-semibold text-secondary"
              style={{ fontSize: 'calc(0.84rem * var(--widget-fit-scale, 1))' }}
            >
              Lucky WAF
            </span>
            {stats && (
              <span
                className="truncate tabular-nums text-tertiary"
                style={{
                  fontSize: 'calc(0.70rem * var(--widget-fit-scale, 1))',
                }}
              >
                {compact
                  ? `拦截 ${stats.wafBlocked}`
                  : `拦截 ${stats.wafBlocked} · 登录失败 ${totalLoginFailed}`}
              </span>
            )}
          </div>
          <div className="flex flex-none items-center gap-0.5">
            {adminUrl && (
              <a
                href={adminUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="打开 Lucky 后台"
                title="打开 Lucky 后台"
                className="rounded-control p-1 text-tertiary transition-colors hover:bg-overlay-hover hover:text-primary"
                onClick={(e) => e.stopPropagation()}
              >
                <ExternalLink size={12} />
              </a>
            )}
            <button
              type="button"
              aria-label="刷新日志"
              title="刷新日志"
              className="rounded-control p-1 text-tertiary transition-colors hover:bg-overlay-hover hover:text-primary"
              onClick={(e) => {
                e.stopPropagation();
                void mutate();
              }}
            >
              <RefreshCw size={12} />
            </button>
          </div>
        </div>

        {isLoading && !data ? (
          <span className="text-sm text-tertiary">加载中…</span>
        ) : !data?.configured ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
            <ShieldAlert size={20} className="text-tertiary" />
            <span
              className="font-medium text-secondary"
              style={{ fontSize: 'calc(0.86rem * var(--widget-fit-scale, 1))' }}
            >
              点击配置 Lucky WAF 日志
            </span>
            {!compact && (
              <span
                className="text-tertiary"
                style={{
                  fontSize: 'calc(0.72rem * var(--widget-fit-scale, 1))',
                }}
              >
                查看 Coraza WAF 拦截与后台登录日志
              </span>
            )}
          </div>
        ) : errorText ? (
          <div className="flex min-h-0 flex-1 flex-col gap-1">
            <span className="line-clamp-4 text-xs text-error">{errorText}</span>
            <span className="text-[11px] text-tertiary">
              右键卡片选择「设置」可修改 Lucky 地址或账号密码
            </span>
          </div>
        ) : (
          <>
            {/* 切换标签：WAF 拦截 / 登录日志 */}
            <div
              className="flex flex-none gap-1 rounded-control bg-muted/50 p-0.5"
              role="tablist"
              aria-label="Lucky 日志类型"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'waf'}
                onClick={(e) => {
                  e.stopPropagation();
                  setTab('waf');
                }}
                className={`flex flex-1 items-center justify-center gap-1 rounded-control px-1.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  tab === 'waf'
                    ? 'bg-surface text-primary shadow-sm'
                    : 'text-secondary hover:text-primary'
                }`}
                style={{
                  fontSize: 'calc(0.74rem * var(--widget-fit-scale, 1))',
                }}
              >
                <ShieldAlert size={11} className="flex-none text-rose-500" />
                WAF 拦截
                <span className="tabular-nums text-tertiary">
                  {stats?.wafBlocked ?? 0}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                title="Lucky 后台登录与各反代服务（如 tr.chrun.top:19630）的登录记录，最多显示最近 100 条，超出后自动挤掉最旧的一条"
                onClick={(e) => {
                  e.stopPropagation();
                  setTab('login');
                }}
                className={`flex flex-1 items-center justify-center gap-1 rounded-control px-1.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  tab === 'login'
                    ? 'bg-surface text-primary shadow-sm'
                    : 'text-secondary hover:text-primary'
                }`}
                style={{
                  fontSize: 'calc(0.74rem * var(--widget-fit-scale, 1))',
                }}
              >
                <Clock3 size={11} className="flex-none text-cyan-500" />
                登录日志
                <span className="tabular-nums text-tertiary">{loginTotal}</span>
              </button>
            </div>

            {tab === 'waf' ? (
              wafLogs.length === 0 ? (
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 text-center">
                  <ShieldCheck size={18} className="text-emerald-500" />
                  <span
                    className="text-secondary"
                    style={{
                      fontSize: 'calc(0.80rem * var(--widget-fit-scale, 1))',
                    }}
                  >
                    暂无 WAF 拦截记录
                  </span>
                  {!compact && (
                    <span
                      className="text-tertiary"
                      style={{
                        fontSize: 'calc(0.68rem * var(--widget-fit-scale, 1))',
                      }}
                    >
                      有攻击请求被 Coraza WAF 拦截时会显示在这里
                    </span>
                  )}
                </div>
              ) : (
                <ul className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-0.5">
                  {wafLogs.map((item) => (
                    <WafRow key={item.id} item={item} vpnCidrs={vpnCidrs} />
                  ))}
                </ul>
              )
            ) : loginTimeline.length === 0 ? (
              <div className="flex min-h-0 flex-1 items-center justify-center">
                <span
                  className="text-tertiary"
                  style={{
                    fontSize: 'calc(0.80rem * var(--widget-fit-scale, 1))',
                  }}
                >
                  暂无登录记录
                </span>
              </div>
            ) : (
              <ul className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-0.5">
                {loginTimeline.map((entry) =>
                  entry.kind === 'admin' ? (
                    <LoginRow
                      key={`admin:${entry.log.id}`}
                      item={entry.log}
                      vpnCidrs={vpnCidrs}
                      serviceHost={serviceHost}
                    />
                  ) : (
                    <ServiceLoginRow
                      key={`service:${entry.log.id}`}
                      item={entry.log}
                      vpnCidrs={vpnCidrs}
                    />
                  ),
                )}
              </ul>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
