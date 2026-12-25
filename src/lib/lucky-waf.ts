/**
 * Lucky WAF / 登录日志读取客户端
 *
 * Lucky v2 没有可用的 OpenToken，读取日志中心需要走管理员后台登录流程：
 * 1. GET /api/login/challenge（必须携带随机 `Lucky-Login-Session` 请求头）
 * 2. 用返回的 RSA 公钥按 PKCS#1 v1.5 加密登录 JSON（>120 字节按字符分块，用 `.` 连接）
 * 3. POST /api/login 换取 JWT，之后请求头带 `Lucky-Admin-Token: <token>`
 *
 * 日志来自 `/api/logscenter/query`：
 * - 登录日志：流 `lucky`（module=luckyweb），关键词「登录」过滤出成功 / 失败记录
 * - WAF 攻击日志：`webservice_rule_corazawaf:*` 各规则流里带 `fields` 的结构化拦截事件
 *   （`coraza_module` 只记录模块启动等运行信息，作为无结构化字段的兜底）
 *
 * Lucky 管理后台通常使用自签 HTTPS 证书，这里用 node:https 直连并关闭证书校验。
 */

import { constants, createHash, publicEncrypt, randomBytes } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

export interface LuckyWafConfig {
  /** Lucky 管理后台地址，如 https://192.168.50.129:3601 */
  url: string;
  username: string;
  password: string;
  /** 额外识别为「VPN 网段」的 CIDR（逗号分隔） */
  vpnCidrs?: string;
}

export interface LuckyWafLog {
  id: string;
  time: string;
  timestampMs: number;
  /** block / log / allow 等 */
  action: string;
  /** sqli / xss / unknown 等 */
  category: string;
  clientIP: string;
  host: string;
  method: string;
  path: string;
  message: string;
  statusCode: number | null;
  severity: string;
  /** 来源规则名称（如「极空间」「路由器」） */
  ruleName: string;
}

export interface LuckyLoginLog {
  id: string;
  time: string;
  timestampMs: number;
  ip: string;
  success: boolean;
  level: string;
  /** 去掉「[客户端 IP：x]」前缀后的日志正文 */
  message: string;
}

export interface LuckyWafSnapshot {
  wafLogs: LuckyWafLog[];
  loginLogs: LuckyLoginLog[];
  stats: {
    wafTotal: number;
    wafBlocked: number;
    loginSuccess: number;
    loginFailed: number;
    lastBlockAt: string | null;
  };
  fetchedAt: string;
}

interface LuckyEnvelope {
  ret?: number;
  msg?: string;
}

interface ChallengeResponse extends LuckyEnvelope {
  challengeId?: string;
  nonce?: string;
  publicKey?: string;
}

interface LoginResponse extends LuckyEnvelope {
  token?: string;
}

interface LogStreamItem {
  stream: string;
  module?: string;
  type?: string;
  displayName?: string;
}

interface StreamsResponse extends LuckyEnvelope {
  items?: LogStreamItem[];
}

export interface RawLogEntry {
  seq?: string;
  tsMs?: number;
  time?: string;
  stream?: string;
  module?: string;
  level?: string;
  msg?: string;
  fields?: Record<string, unknown>;
}

interface QueryResponse extends LuckyEnvelope {
  logs?: RawLogEntry[];
}

const REQUEST_TIMEOUT_MS = 10_000;
const RSA_CHUNK_MAX_BYTES = 120;
const WAF_LOG_LIMIT_PER_STREAM = 30;
const LOGIN_LOG_LIMIT = 100;
const MAX_WAF_LOGS = 30;
const MAX_LOGIN_LOGS = 30;

interface CachedToken {
  token: string;
  expiresAt: number;
}

const globalState = globalThis as typeof globalThis & {
  luckyWafTokens?: Map<string, CachedToken>;
};
if (!globalState.luckyWafTokens) {
  globalState.luckyWafTokens = new Map<string, CachedToken>();
}
const tokenCache = globalState.luckyWafTokens;

export function normalizeLuckyWafBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Lucky 后台地址仅支持 http/https');
  }
  return trimmed;
}

function tokenCacheKey(baseUrl: string, config: LuckyWafConfig): string {
  const secret = createHash('sha256')
    .update(`${config.username}\n${config.password}`)
    .digest('hex')
    .slice(0, 16);
  return `${baseUrl}|${config.username}|${secret}`;
}

function jwtExpiresAt(token: string): number {
  try {
    const body = token.split('.')[1] ?? '';
    const payload = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8'),
    ) as {
      exp?: unknown;
    };
    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp)) {
      return payload.exp * 1000;
    }
  } catch {
    // 非标准 JWT 时退回 30 分钟缓存
  }
  return Date.now() + 30 * 60 * 1000;
}

function requestJson<T>(
  target: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
  } = {},
): Promise<{ status: number; data: T }> {
  const url = new URL(target);
  const payload =
    options.body === undefined
      ? undefined
      : Buffer.from(JSON.stringify(options.body), 'utf8');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers ?? {}),
  };
  if (payload) {
    headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = String(payload.length);
  }
  const method = options.method ?? 'GET';

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };
    const onResponse = (res: import('node:http').IncomingMessage) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        const status = res.statusCode ?? 0;
        let parsed: unknown;
        try {
          parsed = text ? JSON.parse(text) : {};
        } catch {
          finish(() =>
            reject(
              new Error(
                `Lucky API 响应解析失败（HTTP ${status}）：${text.slice(0, 120)}`,
              ),
            ),
          );
          return;
        }
        finish(() => resolve({ status, data: parsed as T }));
      });
      res.on('error', (error) =>
        finish(() => reject(new Error(`Lucky API 响应错误: ${error.message}`))),
      );
    };

    const req =
      url.protocol === 'http:'
        ? httpRequest(
            url,
            { method, headers, timeout: REQUEST_TIMEOUT_MS },
            onResponse,
          )
        : httpsRequest(
            url,
            {
              method,
              headers,
              timeout: REQUEST_TIMEOUT_MS,
              rejectUnauthorized: false,
            },
            onResponse,
          );
    req.on('timeout', () =>
      req.destroy(
        new Error(`Lucky API 请求超时（${REQUEST_TIMEOUT_MS / 1000}s）`),
      ),
    );
    req.on('error', (error) =>
      finish(() => reject(new Error(`Lucky API 请求失败: ${error.message}`))),
    );
    if (payload) req.write(payload);
    req.end();
  });
}

/** 按 UTF-8 字节数把明文切成 ≤120 字节的块，分别 RSA 加密后用 `.` 连接 */
export function encryptLuckyLoginPayload(
  publicKey: string,
  payload: string,
): string {
  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  for (const ch of payload) {
    const size = Buffer.byteLength(ch, 'utf8');
    if (current && currentBytes + size > RSA_CHUNK_MAX_BYTES) {
      chunks.push(current);
      current = '';
      currentBytes = 0;
    }
    current += ch;
    currentBytes += size;
  }
  if (current) chunks.push(current);
  return chunks
    .map((chunk) =>
      publicEncrypt(
        { key: publicKey, padding: constants.RSA_PKCS1_PADDING },
        Buffer.from(chunk, 'utf8'),
      ).toString('base64'),
    )
    .join('.');
}

async function loginLucky(
  baseUrl: string,
  config: LuckyWafConfig,
): Promise<string> {
  const session = randomBytes(32).toString('hex');
  const headers = { 'Lucky-Login-Session': session };
  const challenge = await requestJson<ChallengeResponse>(
    `${baseUrl}/api/login/challenge`,
    { headers },
  );
  const ch = challenge.data;
  if (ch.ret !== 0 || !ch.publicKey || !ch.challengeId || !ch.nonce) {
    throw new Error(
      `Lucky 登录挑战失败：${ch.msg ?? '后台未返回有效的登录挑战'}`,
    );
  }
  const payload = JSON.stringify({
    account: config.username,
    password: config.password,
    twoFA: '',
    challengeId: ch.challengeId,
    nonce: ch.nonce,
  });
  const cipherText = encryptLuckyLoginPayload(ch.publicKey, payload);
  const result = await requestJson<LoginResponse>(`${baseUrl}/api/login`, {
    method: 'POST',
    headers,
    body: { challengeId: ch.challengeId, cipherText },
  });
  const data = result.data;
  if (data.ret !== 0 || !data.token) {
    throw new Error(
      `Lucky 登录失败：${data.msg ?? '请检查账号密码与后台地址'}`,
    );
  }
  return data.token;
}

async function getToken(
  baseUrl: string,
  config: LuckyWafConfig,
): Promise<string> {
  const key = tokenCacheKey(baseUrl, config);
  const cached = tokenCache.get(key);
  if (cached && cached.expiresAt - 60_000 > Date.now()) {
    return cached.token;
  }
  const token = await loginLucky(baseUrl, config);
  tokenCache.set(key, { token, expiresAt: jwtExpiresAt(token) });
  return token;
}

function isLoginInvalid(
  status: number,
  body: LuckyEnvelope | undefined,
): boolean {
  if (status === 401) return true;
  if (!body) return false;
  if (body.ret === -1) return true;
  const msg = (body.msg ?? '').toLowerCase();
  return (
    msg.includes('login invalid') ||
    msg.includes('未登录') ||
    msg.includes('登录失效')
  );
}

async function luckyApiGet<T extends LuckyEnvelope>(
  baseUrl: string,
  path: string,
  config: LuckyWafConfig,
): Promise<T> {
  const requestOnce = async (token: string) =>
    requestJson<T>(`${baseUrl}${path}`, {
      headers: { 'Lucky-Admin-Token': token },
    });
  let token = await getToken(baseUrl, config);
  let res = await requestOnce(token);
  if (isLoginInvalid(res.status, res.data)) {
    tokenCache.delete(tokenCacheKey(baseUrl, config));
    token = await getToken(baseUrl, config);
    res = await requestOnce(token);
  }
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Lucky API 响应错误：HTTP ${res.status}`);
  }
  if (isLoginInvalid(res.status, res.data) || res.data.ret !== 0) {
    throw new Error(
      `Lucky API 错误：${res.data.msg ?? res.data.ret ?? '未知错误'}`,
    );
  }
  return res.data;
}

function safeString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function parseWafLog(
  entry: RawLogEntry,
  ruleName: string,
): LuckyWafLog | null {
  const fields = entry.fields;
  if (!fields) return null;
  const event = safeString(fields.event);
  const action = safeString(fields.action);
  // 只保留结构化 WAF 事件；模块启动 / 配置加载等普通日志不列入攻击日志
  if (!action && event !== 'web.waf.completed') return null;
  const timestampMs =
    typeof entry.tsMs === 'number'
      ? entry.tsMs
      : typeof fields.timestamp === 'number'
        ? fields.timestamp * 1000
        : Date.parse(entry.time ?? '') || 0;
  const stream = entry.stream ?? 'coraza';
  const seq = entry.seq ?? String(timestampMs);
  const statusCode =
    typeof fields.statusCode === 'number' ? fields.statusCode : null;
  return {
    id: `${stream}:${seq}`,
    time: entry.time ?? new Date(timestampMs).toISOString(),
    timestampMs,
    action: action || 'block',
    category: safeString(fields.attackCategory) || 'unknown',
    clientIP: safeString(fields.clientIP) || '未知 IP',
    host: safeString(fields.host),
    method: safeString(fields.method).toUpperCase(),
    path: safeString(fields.path) || '/',
    message:
      safeString(fields.message) ||
      (entry.msg && !entry.msg.startsWith('{') ? entry.msg : '') ||
      'WAF 拦截',
    statusCode,
    severity: safeString(fields.severity) || safeString(fields.riskLevel),
    ruleName: ruleName || 'Coraza WAF',
  };
}

export function parseLoginLog(
  entry: RawLogEntry,
  fallbackName: string,
): LuckyLoginLog | null {
  const msg = entry.msg ?? '';
  if (!/登录/.test(msg)) return null;
  const ipMatch = msg.match(/客户端\s*IP[：:]\s*([^\]\s]+)/);
  const timestampMs =
    typeof entry.tsMs === 'number'
      ? entry.tsMs
      : Date.parse(entry.time ?? '') || 0;
  const stream = entry.stream ?? 'lucky';
  const seq = entry.seq ?? String(timestampMs);
  const success = /登录成功/.test(msg);
  const message =
    msg.replace(/^\[客户端\s*IP[：:][^\]]*\]\s*/, '').trim() || msg;
  return {
    id: `${stream}:${seq}`,
    time: entry.time ?? new Date(timestampMs).toISOString(),
    timestampMs,
    ip: ipMatch?.[1] ?? '未知 IP',
    success,
    level: entry.level ?? (success ? 'info' : 'warn'),
    message: message || fallbackName,
  };
}

/**
 * 登录 Lucky 并拉取 WAF 攻击日志 + 管理后台登录日志。
 * 同时用于「保存配置前验证连接」与挂件数据刷新。
 */
export async function fetchLuckyWafSnapshot(
  config: LuckyWafConfig,
): Promise<LuckyWafSnapshot> {
  const baseUrl = normalizeLuckyWafBaseUrl(config.url);
  const streamList = await luckyApiGet<StreamsResponse>(
    baseUrl,
    '/api/logscenter/streams',
    config,
  );
  const streams = streamList.items ?? [];
  const wafStreams = streams.filter(
    (item) =>
      item.stream === 'coraza_module' ||
      item.stream.startsWith('webservice_rule_corazawaf:'),
  );

  const wafResults = await Promise.all(
    wafStreams.map(async (item) => {
      try {
        const query = await luckyApiGet<QueryResponse>(
          baseUrl,
          `/api/logscenter/query?stream=${encodeURIComponent(item.stream)}&limit=${WAF_LOG_LIMIT_PER_STREAM}`,
          config,
        );
        return (query.logs ?? []).flatMap((log) => {
          const parsed = parseWafLog(log, item.displayName ?? '');
          return parsed ? [parsed] : [];
        });
      } catch {
        // 单条规则流读取失败不影响其它规则展示
        return [];
      }
    }),
  );

  const dedupWaf = new Map<string, LuckyWafLog>();
  for (const entry of wafResults.flat()) {
    if (!dedupWaf.has(entry.id)) dedupWaf.set(entry.id, entry);
  }
  const allWafLogs = [...dedupWaf.values()].sort(
    (a, b) => b.timestampMs - a.timestampMs,
  );
  const wafLogs = allWafLogs.slice(0, MAX_WAF_LOGS);

  const loginQuery = await luckyApiGet<QueryResponse>(
    baseUrl,
    `/api/logscenter/query?stream=lucky&limit=${LOGIN_LOG_LIMIT}&keyword=${encodeURIComponent('登录')}`,
    config,
  );
  const dedupLogin = new Map<string, LuckyLoginLog>();
  for (const raw of loginQuery.logs ?? []) {
    const parsed = parseLoginLog(raw, '');
    if (parsed && !dedupLogin.has(parsed.id)) dedupLogin.set(parsed.id, parsed);
  }
  const allLoginLogs = [...dedupLogin.values()].sort(
    (a, b) => b.timestampMs - a.timestampMs,
  );
  const loginLogs = allLoginLogs.slice(0, MAX_LOGIN_LOGS);

  const loginSuccess = allLoginLogs.filter((item) => item.success).length;
  const loginFailed = allLoginLogs.length - loginSuccess;
  const wafBlocked = allWafLogs.filter(
    (item) => item.action === 'block' || item.statusCode === 403,
  ).length;

  return {
    wafLogs,
    loginLogs,
    stats: {
      wafTotal: allWafLogs.length,
      wafBlocked,
      loginSuccess,
      loginFailed,
      lastBlockAt: wafLogs[0]?.time ?? null,
    },
    fetchedAt: new Date().toISOString(),
  };
}

export const LUCKY_WAF_CATEGORY_LABELS: Record<string, string> = {
  sqli: 'SQL 注入',
  xss: 'XSS 跨站',
  rce: '命令执行',
  lfi: '路径遍历',
  rfi: '远程包含',
  'protocol-violation': '协议异常',
  'protocol attack': '协议攻击',
  scanner: '扫描探测',
  'bot activity': '爬虫访问',
  unknown: '异常请求',
};

export function formatLuckyWafCategory(category: string): string {
  const key = category.trim().toLowerCase();
  return (
    LUCKY_WAF_CATEGORY_LABELS[key] ??
    (category ? category.toUpperCase() : '异常请求')
  );
}

/** 拼接给前端的「打开 Lucky 后台」地址（去掉末尾斜杠） */
export function luckyAdminUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}
