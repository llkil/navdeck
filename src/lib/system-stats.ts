import { statfs } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import type { SystemStats } from '@/types';

const EMPTY: SystemStats = {
  available: false,
  hostname: '',
  platform: '',
  uptimeSeconds: 0,
  cpuPercent: 0,
  cpuCores: 0,
  loadAvg: [0, 0, 0],
  memTotalBytes: 0,
  memUsedBytes: 0,
  memPercent: 0,
  diskTotalBytes: 0,
  diskUsedBytes: 0,
  diskPercent: 0,
  netRxBytesPerSec: 0,
  netTxBytesPerSec: 0,
};

type CpuSample = { total: number; idle: number; at: number };
type NetSample = { rx: number; tx: number; at: number };
let lastCpu: CpuSample | null = null;
let lastNet: NetSample | null = null;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function readCpuSample(): Promise<CpuSample | null> {
  try {
    const raw = await readFile('/proc/stat', 'utf8');
    const line = raw.split('\n')[0] ?? '';
    const parts = line.trim().split(/\s+/).slice(1).map(Number);
    if (parts.length < 4 || parts.some((n) => !Number.isFinite(n))) {
      return null;
    }
    const idle = parts[3] + (parts[4] ?? 0);
    const total = parts.reduce((sum, n) => sum + n, 0);
    return { total, idle, at: Date.now() };
  } catch {
    return null;
  }
}

async function readNetSample(): Promise<NetSample | null> {
  try {
    const raw = await readFile('/proc/net/dev', 'utf8');
    let rx = 0;
    let tx = 0;
    for (const line of raw.split('\n').slice(2)) {
      const match = line.trim().match(/^([^:]+):\s*(.+)$/);
      if (!match) continue;
      const iface = match[1].trim();
      // lo 回环不算实际网络吞吐
      if (iface === 'lo') continue;
      const cols = match[2].trim().split(/\s+/).map(Number);
      if (cols.length < 9) continue;
      rx += cols[0] || 0;
      tx += cols[8] || 0;
    }
    return { rx, tx, at: Date.now() };
  } catch {
    return null;
  }
}

async function readMemInfo(): Promise<{
  total: number;
  available: number;
} | null> {
  try {
    const raw = await readFile('/proc/meminfo', 'utf8');
    const get = (key: string) => {
      const m = raw.match(new RegExp(`^${key}:\\s*(\\d+)\\s*kB`, 'm'));
      return m ? Number(m[1]) * 1024 : 0;
    };
    const total = get('MemTotal');
    const available = get('MemAvailable') || get('MemFree');
    if (!total) return null;
    return { total, available };
  } catch {
    return null;
  }
}

async function readDiskUsage(): Promise<{ total: number; used: number }> {
  for (const path of ['/app/data', '/']) {
    try {
      const s = await statfs(path);
      const total = Number(s.bsize) * Number(s.blocks);
      const free = Number(s.bsize) * Number(s.bfree);
      if (total > 0) return { total, used: Math.max(0, total - free) };
    } catch {
      // 尝试下一个挂载点
    }
  }
  return { total: 0, used: 0 };
}

/** 采集系统状态（Linux 容器内读取 /proc 与挂载点；非 Linux 优雅降级） */
export async function getSystemStats(): Promise<SystemStats> {
  if (process.platform === 'win32') return EMPTY;

  let cpuNow = await readCpuSample();
  if (!lastCpu && cpuNow) {
    // 首次请求无历史样本，短暂采样一次让 CPU 数字立即可用
    await sleep(120);
    const second = await readCpuSample();
    if (second && cpuNow) {
      const deltaTotal = second.total - cpuNow.total;
      const deltaIdle = second.idle - cpuNow.idle;
      const cpuPercent =
        deltaTotal > 0
          ? Math.max(0, Math.min(100, (1 - deltaIdle / deltaTotal) * 100))
          : 0;
      lastCpu = second;
      lastNet = await readNetSample();
      return buildStats(cpuPercent, 0);
    }
  }

  let cpuPercent = 0;
  if (cpuNow) {
    if (lastCpu && cpuNow.total > lastCpu.total) {
      const deltaTotal = cpuNow.total - lastCpu.total;
      const deltaIdle = Math.max(0, cpuNow.idle - lastCpu.idle);
      cpuPercent = Math.max(
        0,
        Math.min(100, (1 - deltaIdle / deltaTotal) * 100),
      );
    }
    lastCpu = cpuNow;
    cpuNow = null;
  }

  let netRx = 0;
  let netTx = 0;
  const netNow = await readNetSample();
  if (netNow) {
    if (lastNet && netNow.at > lastNet.at) {
      const seconds = (netNow.at - lastNet.at) / 1000;
      netRx = Math.max(0, netNow.rx - lastNet.rx) / seconds;
      netTx = Math.max(0, netNow.tx - lastNet.tx) / seconds;
    }
    lastNet = netNow;
  }

  return buildStats(cpuPercent, netRx, netTx);
}

async function buildStats(
  cpuPercent: number,
  netRxBytesPerSec: number,
  netTxBytesPerSec = 0,
): Promise<SystemStats> {
  const mem = await readMemInfo();
  const memTotal = mem?.total || os.totalmem();
  const memAvailable = mem?.available || os.freemem();
  const memUsed = Math.max(0, memTotal - memAvailable);
  const disk = await readDiskUsage();
  const loadAvg = os.loadavg();
  return {
    available: true,
    hostname: os.hostname(),
    platform: `${os.platform()} ${os.release()}`,
    uptimeSeconds: Math.round(os.uptime()),
    cpuPercent: Math.round(cpuPercent * 10) / 10,
    cpuCores: os.cpus().length,
    loadAvg: [
      Math.round((loadAvg[0] ?? 0) * 100) / 100,
      Math.round((loadAvg[1] ?? 0) * 100) / 100,
      Math.round((loadAvg[2] ?? 0) * 100) / 100,
    ],
    memTotalBytes: memTotal,
    memUsedBytes: memUsed,
    memPercent: memTotal > 0 ? Math.round((memUsed / memTotal) * 1000) / 10 : 0,
    diskTotalBytes: disk.total,
    diskUsedBytes: disk.used,
    diskPercent:
      disk.total > 0 ? Math.round((disk.used / disk.total) * 1000) / 10 : 0,
    netRxBytesPerSec: Math.round(netRxBytesPerSec),
    netTxBytesPerSec: Math.round(netTxBytesPerSec),
  };
}