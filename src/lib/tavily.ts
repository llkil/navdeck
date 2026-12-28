export interface TavilySearchOptions {
  maxResults?: number;
  includeDomains?: string[];
  searchDepth?: 'basic' | 'advanced';
  includeRawContent?: boolean;
  timeoutMs?: number;
}

export interface TavilySearchResult {
  title: string;
  url: string;
  content: string;
  rawContent?: string;
  score?: number;
  publishedDate?: string;
}

interface TavilyApiResult {
  title?: unknown;
  url?: unknown;
  content?: unknown;
  raw_content?: unknown;
  score?: unknown;
  published_date?: unknown;
}

interface TavilyApiResponse {
  results?: TavilyApiResult[];
}

const DEFAULT_TIMEOUT_MS = 45_000;

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** 调用 Tavily Search API（服务端使用，API Key 不落日志） */
export async function tavilySearch(
  apiKey: string,
  query: string,
  options: TavilySearchOptions = {},
): Promise<TavilySearchResult[]> {
  const key = apiKey.trim();
  if (!key) throw new Error('未配置 Tavily API Key');

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );
  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        topic: 'general',
        search_depth: options.searchDepth ?? 'advanced',
        max_results: options.maxResults ?? 8,
        include_answer: false,
        include_raw_content: options.includeRawContent ?? true,
        ...(options.includeDomains && options.includeDomains.length > 0
          ? { include_domains: options.includeDomains }
          : {}),
      }),
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      const message = await response.text().catch(() => '');
      let detail = message.trim().slice(0, 200);
      try {
        const parsed = JSON.parse(message) as {
          detail?: { error?: string } | string;
          error?: string;
        };
        detail =
          typeof parsed.detail === 'string'
            ? parsed.detail
            : (parsed.detail?.error ?? parsed.error ?? detail);
      } catch {
        // 非 JSON 错误响应直接使用截断文本
      }
      throw new Error(
        `Tavily 请求失败（${response.status}）${detail ? `：${detail}` : ''}`,
      );
    }

    const data = (await response.json()) as TavilyApiResponse;
    if (!Array.isArray(data.results)) return [];
    return data.results
      .map((item) => ({
        title: asString(item.title),
        url: asString(item.url),
        content: asString(item.content),
        rawContent: asString(item.raw_content) || undefined,
        score: typeof item.score === 'number' ? item.score : undefined,
        publishedDate: asString(item.published_date) || undefined,
      }))
      .filter((item) => item.url.length > 0);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Tavily 请求超时');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
