import { readFile } from 'node:fs/promises';
import os from 'node:os';

export interface HostMemoryUsage {
  totalBytes: number;
  usedBytes: number;
  percent: number;
}

/**
 * 读取宿主机整机内存使用率。
 * Linux/容器内使用 /proc/meminfo 的 MemTotal - MemAvailable（排除可回收缓存）；
 * 其他平台退化到 os.totalmem / os.freemem。
 */
export async function getHostMemoryUsage(): Promise<HostMemoryUsage> {
  let total = 0;
  let available = 0;
  try {
    const raw = await readFile('/proc/meminfo', 'utf8');
    const get = (key: string) => {
      const m = raw.match(new RegExp(`^${key}:\\s*(\\d+)\\s*kB`, 'm'));
      return m ? Number(m[1]) * 1024 : 0;
    };
    total = get('MemTotal');
    available = get('MemAvailable') || get('MemFree');
  } catch {
    // 非 Linux 环境走 os 回退
  }
  if (!total) {
    total = os.totalmem();
    available = os.freemem();
  }
  const used = Math.max(0, total - available);
  return {
    totalBytes: total,
    usedBytes: used,
    percent: total > 0 ? Math.round((used / total) * 1000) / 10 : 0,
  };
}