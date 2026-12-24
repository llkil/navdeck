import type { Card, ResolvedUrl } from '@/types';

/**
 * 网络模式与 URL 选择工具
 *
 * - auto: 优先外网（外网不可达时回退内网，需要探测）
 * - internal: 强制内网 URL
 * - external: 强制外网 URL
 *
 * 同步选 URL 的 resolveCardUrl 已删除：auto 模式必须靠探测结果决定，
 * 内外网强制模式由前端直接取 internalUrl/externalUrl 即可。
 */

/** 单次探测结果：可达性与请求耗时（毫秒） */
export interface ProbeResult {
  ok: boolean;
  latencyMs: number | null;
}

/**
 * HTTP 响应是否代表「服务在线」。
 *
 * 只要目标端口上的 HTTP 服务给出了响应就说明服务存活：
 * 401/403（需要登录，如 Transmission / Dash）、404（根路径没有页面，
 * 如 IPTV、极影视）都算在线；只有 5xx（含反代返回的 502/503/504，
 * 表示上游服务挂了）才算离线。网络错误/超时由调用方按离线处理。
 */
export function isReachableHttpStatus(status: number): boolean {
  return status >= 100 && status < 500;
}

/** 需要回退 GET 的状态：部分服务不支持 HEAD 或对 HEAD 返回 404/405/501 */
function shouldRetryWithGet(status: number): boolean {
  return status === 404 || status === 405 || status === 501;
}

/** 探测单个 URL，同时记录可达时的耗时（3 秒超时，HEAD 失败回退 GET） */
export async function probeUrlDetailed(
  url: string,
  timeoutMs = 3000,
): Promise<ProbeResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();
  try {
    // 先尝试 HEAD（节省流量），不支持再 GET
    let res = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
      redirect: 'follow',
    });
    if (shouldRetryWithGet(res.status)) {
      // 某些服务不支持 HEAD，回退到 GET
      res = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        redirect: 'follow',
      });
    }
    return isReachableHttpStatus(res.status)
      ? { ok: true, latencyMs: Math.max(0, Date.now() - startedAt) }
      : { ok: false, latencyMs: null };
  } catch {
    return { ok: false, latencyMs: null };
  } finally {
    clearTimeout(timer);
  }
}

/** 探测单个 URL 是否可达（3 秒超时，HEAD 方法，失败回退 GET） */
export async function probeUrl(
  url: string,
  timeoutMs = 3000,
): Promise<boolean> {
  return (await probeUrlDetailed(url, timeoutMs)).ok;
}

/** 并发探测多个 URL（带耗时），限制并发数避免请求风暴 */
export async function probeUrlsDetailed(
  urls: string[],
  options?: { timeoutMs?: number; concurrency?: number },
): Promise<ProbeResult[]> {
  const timeoutMs = options?.timeoutMs ?? 3000;
  const concurrency = options?.concurrency ?? 6;
  const results: ProbeResult[] = new Array(urls.length).fill({
    ok: false,
    latencyMs: null,
  });

  let index = 0;
  async function worker() {
    while (index < urls.length) {
      const i = index++;
      results[i] = await probeUrlDetailed(urls[i], timeoutMs);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, urls.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

/** 并发探测多个 URL，限制并发数避免请求风暴 */
export async function probeUrls(
  urls: string[],
  options?: { timeoutMs?: number; concurrency?: number },
): Promise<boolean[]> {
  const detailed = await probeUrlsDetailed(urls, options);
  return detailed.map((result) => result.ok);
}

/** 根据 auto 模式探测结果决定最终 URL */
export function resolveAutoUrl(
  card: Pick<Card, 'internalUrl' | 'externalUrl'>,
  probeResults: { internal: boolean; external: boolean },
): ResolvedUrl {
  // 优先外网可达，其次内网，最后兜底外网
  if (probeResults.external) {
    return { url: card.externalUrl, source: 'external' };
  }
  if (probeResults.internal) {
    return { url: card.internalUrl, source: 'internal' };
  }
  return { url: card.externalUrl, source: 'external' };
}
