import Docker from 'dockerode';
import { getHostMemoryUsage } from '@/lib/host-memory';
import type {
  DockerEngineInfo,
  DockerResourceSummary,
  DockerStatusSummary,
} from '@/types';

/**
 * Docker 客户端单例
 *
 * - 默认连接 unix socket /var/run/docker.sock
 * - 通过 DOCKER_HOST 环境变量可切换（tcp://host:port）
 * - 连接失败时降级为不可用（API 返回空数据 + 可用=false）
 */

let dockerInstance: Docker | null = null;

export function getDocker(): Docker | null {
  if (dockerInstance) return dockerInstance;

  try {
    const host = process.env.DOCKER_HOST;
    if (host) {
      // 支持 tcp://host:port 格式
      const url = new URL(host);
      dockerInstance = new Docker({
        host: url.hostname,
        port: Number(url.port || 2375),
        protocol: url.protocol === 'https:' ? 'https' : 'http',
      });
    } else {
      // 默认 unix socket
      dockerInstance = new Docker();
    }
  } catch (e) {
    console.error('Docker 初始化失败', e);
    return null;
  }
  return dockerInstance;
}

/** 检查 Docker 是否可用 */
export async function isDockerAvailable(): Promise<boolean> {
  const docker = getDocker();
  if (!docker) return false;
  try {
    await docker.ping();
    return true;
  } catch {
    return false;
  }
}

/** 常见 Web 端口优先级（按私网端口匹配，越靠前越优先作为容器网页入口） */
const WEB_PORT_PRIORITY = [
  80, 443, 8080, 3000, 5000, 8000, 8096, 8090, 8888, 9000, 9001, 8081,
];

/**
 * 根据容器已发布端口推导可访问的 Web 入口地址
 *
 * - 只取 TCP 且宿主机端口已发布的映射，忽略仅绑定回环地址的端口
 * - 多个端口时优先常见 Web 端口（如 80 / 8080 / 3000 / 8096）
 * - host 取自访问 NavDeck 时的主机名，内网 IP 或域名访问都能拼出可用地址
 */
export function resolveContainerWebUrl(
  ports:
    | Array<{
        IP?: string;
        PrivatePort?: number;
        PublicPort?: number;
        Type?: string;
      }>
    | undefined,
  host?: string,
): string | null {
  if (!host || !ports?.length) return null;
  const published = ports.filter(
    (p) =>
      p.Type === 'tcp' &&
      typeof p.PublicPort === 'number' &&
      p.PublicPort > 0 &&
      p.IP !== '127.0.0.1' &&
      p.IP !== '::1',
  );
  if (published.length === 0) return null;
  const score = (privatePort: number) => {
    const index = WEB_PORT_PRIORITY.indexOf(privatePort);
    return index >= 0 ? index : WEB_PORT_PRIORITY.length + privatePort;
  };
  const best = [...published].sort(
    (a, b) => score(a.PrivatePort ?? 0) - score(b.PrivatePort ?? 0),
  )[0];
  const hostPart = host.includes(':') ? `[${host}]` : host;
  return `http://${hostPart}:${best.PublicPort}`;
}

/** 获取容器状态聚合（运行中 / 总数 / 停止 / 运行容器名） */
export async function getDockerStatus(host?: string): Promise<DockerStatusSummary> {
  const docker = getDocker();
  if (!docker) {
    return {
      running: 0,
      total: 0,
      stopped: 0,
      runningNames: [],
      containers: [],
    };
  }
  try {
    const containers = await docker.listContainers({ all: true });
    const total = containers.length;
    const runningList = containers.filter((c) => c.State === 'running');
    const mapped = containers
      .map((c) => ({
        id: c.Id,
        name: (c.Names[0] ?? '').replace(/^\//, ''),
        state: c.State,
        status: c.Status,
        image: c.Image,
        webUrl: resolveContainerWebUrl(c.Ports, host),
      }))
      .sort((a, b) => {
        const ar = a.state === 'running' ? 0 : 1;
        const br = b.state === 'running' ? 0 : 1;
        return ar - br || a.name.localeCompare(b.name);
      });
    return {
      running: runningList.length,
      total,
      stopped: total - runningList.length,
      runningNames: runningList.map((c) =>
        (c.Names[0] ?? '').replace(/^\//, ''),
      ),
      containers: mapped,
    };
  } catch (e) {
    console.error('获取容器列表失败', e);
    return {
      running: 0,
      total: 0,
      stopped: 0,
      runningNames: [],
      containers: [],
    };
  }
}

export type DockerContainerAction = 'start' | 'stop' | 'restart';

/**
 * 控制单个容器（借鉴 FlatNas / NOWEN 的容器管理能力）
 * 仅允许启停/重启；禁止在页面里操作 NavDeck 自身容器，避免误点把导航页停掉。
 */
export async function controlDockerContainer(
  containerId: string,
  action: DockerContainerAction,
): Promise<{ name: string }> {
  const docker = getDocker();
  if (!docker) throw new Error('Docker 不可用');

  const container = docker.getContainer(containerId);
  const info = await container.inspect();
  const name = (info.Name ?? '').replace(/^\//, '');
  if (/^navdeck/i.test(name)) {
    throw new Error('不能在页面中操作 NavDeck 自身容器');
  }
  try {
    if (action === 'start') await container.start();
    else if (action === 'stop') await container.stop({ t: 8 });
    else await container.restart({ t: 8 });
  } catch (error) {
    const statusCode = (error as { statusCode?: number }).statusCode;
    // 304：已经处于目标状态，按幂等成功处理
    if (statusCode !== 304) throw error;
  }
  return { name };
}

/** 获取 Docker 引擎信息（镜像数 / 版本 / 宿主机 CPU / 内存） */
export async function getDockerEngineInfo(): Promise<DockerEngineInfo> {
  const fallback: DockerEngineInfo = {
    images: 0,
    serverVersion: '',
    cpus: 0,
    memTotalBytes: 0,
  };
  const docker = getDocker();
  if (!docker) return fallback;
  try {
    const info = await docker.info();
    return {
      images: info.Images ?? 0,
      serverVersion: info.ServerVersion ?? '',
      cpus: info.NCPU ?? 0,
      memTotalBytes: info.MemTotal ?? 0,
    };
  } catch (e) {
    console.error('获取引擎信息失败', e);
    return fallback;
  }
}

/**
 * 获取资源水位（聚合 CPU / 内存 / 磁盘 IO）
 *
 * CPU 计算：one-shot stats 返回累计计数，跨请求用上次快照差值折算（运行容器合计占用）。
 * 内存：使用宿主机整机内存使用率（/proc/meminfo MemTotal - MemAvailable）。
 * 之前按各容器 mem_usage / mem_limit 求和会失真：未设置内存限额的容器
 * mem_limit 等于整机内存，多个容器相加后分母被放大，导致百分比远低于实际。
 * 磁盘 IO：Docker 只返回累计字节数，同样按上次快照差值折算速率。
 */
const lastResourceSamples = new Map<
  string,
  {
    cpuUsage: number;
    systemUsage: number;
    read: number;
    write: number;
    at: number;
  }
>();

export async function getDockerResourceStats(): Promise<DockerResourceSummary> {
  const docker = getDocker();
  if (!docker) {
    return {
      cpuPercent: 0,
      memoryPercent: 0,
      diskReadBytesPerSec: 0,
      diskWriteBytesPerSec: 0,
    };
  }

  try {
    const containers = await docker.listContainers({ all: false });
    if (containers.length === 0) {
      return {
        cpuPercent: 0,
        memoryPercent: 0,
        diskReadBytesPerSec: 0,
        diskWriteBytesPerSec: 0,
      };
    }

    const samples1 = await collectSamples(docker, containers);

    // 聚合 CPU / 磁盘 IO；内存直接取宿主机整机水位
    let totalCpuRatio = 0;
    let totalDiskRead = 0;
    let totalDiskWrite = 0;

    for (const sample of samples1) {
      // 对齐上次累计计数；同一时间戳不折算，避免除以 0
      const previous = lastResourceSamples.get(sample.id);
      const elapsedSeconds =
        previous && sample.sampledAt > previous.at
          ? (sample.sampledAt - previous.at) / 1000
          : 0;
      if (previous && elapsedSeconds > 0) {
        // CPU：system_cpu_usage 是宿主机全局值，所有容器共享同一分母，
        // 整机水位 = 各容器 cpuDelta/systemDelta 之和
        const cpuDelta = sample.cpuUsage - previous.cpuUsage;
        const systemDelta = sample.systemUsage - previous.systemUsage;
        if (systemDelta > 0 && cpuDelta > 0) {
          totalCpuRatio += cpuDelta / systemDelta;
        }

        totalDiskRead +=
          Math.max(0, sample.diskRead - previous.read) / elapsedSeconds;
        totalDiskWrite +=
          Math.max(0, sample.diskWrite - previous.write) / elapsedSeconds;
      }
      lastResourceSamples.set(sample.id, {
        cpuUsage: sample.cpuUsage,
        systemUsage: sample.systemUsage,
        read: sample.diskRead,
        write: sample.diskWrite,
        at: sample.sampledAt,
      });
    }

    const cpuPercent = totalCpuRatio * 100;
    const hostMemory = await getHostMemoryUsage();
    const memoryPercent = hostMemory.percent;

    return {
      cpuPercent: Math.min(100, Math.round(cpuPercent * 10) / 10),
      memoryPercent: Math.min(100, Math.round(memoryPercent * 10) / 10),
      diskReadBytesPerSec: Math.round(totalDiskRead),
      diskWriteBytesPerSec: Math.round(totalDiskWrite),
    };
  } catch (e) {
    console.error('获取资源水位失败', e);
    return {
      cpuPercent: 0,
      memoryPercent: 0,
      diskReadBytesPerSec: 0,
      diskWriteBytesPerSec: 0,
    };
  }
}

/** 采样单容器资源 */
type Sample = {
  id: string;
  cpuUsage: number;
  systemUsage: number;
  diskRead: number;
  diskWrite: number;
  sampledAt: number;
};

async function collectSamples(
  docker: Docker,
  containers: Docker.ContainerInfo[],
): Promise<Sample[]> {
  const samples = await Promise.all(
    containers.map(async (c) => {
      try {
        // one-shot 跳过 Docker stats 的内部第二次采样等待
        const stats = await docker
          .getContainer(c.Id)
          .stats({ stream: false, 'one-shot': true });
        const cpu = stats.cpu_stats;

        // CPU
        const cpuUsage = cpu.cpu_usage?.total_usage ?? 0;
        const systemUsage = cpu.system_cpu_usage ?? 0;
        const sampledAt = Date.parse(stats.read) || Date.now();

        // 磁盘 IO（累计字节数）
        let diskRead = 0;
        let diskWrite = 0;
        if (stats.blkio_stats?.io_service_bytes_recursive) {
          for (const io of stats.blkio_stats.io_service_bytes_recursive) {
            if (io.op?.toLowerCase() === 'read') diskRead += io.value ?? 0;
            if (io.op?.toLowerCase() === 'write') diskWrite += io.value ?? 0;
          }
        }

        return {
          id: c.Id,
          cpuUsage,
          systemUsage,
          diskRead,
          diskWrite,
          sampledAt,
        };
      } catch {
        return null;
      }
    }),
  );
  return samples.filter((s): s is Sample => s !== null);
}
