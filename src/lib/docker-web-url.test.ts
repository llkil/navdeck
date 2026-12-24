import { describe, expect, it } from 'vitest';
import { resolveContainerWebUrl } from '@/lib/docker';

describe('resolveContainerWebUrl', () => {
  it('优先常见 Web 端口（跳过 BT 端口）', () => {
    expect(
      resolveContainerWebUrl(
        [
          { IP: '0.0.0.0', PrivatePort: 6881, PublicPort: 16521, Type: 'tcp' },
          { IP: '0.0.0.0', PrivatePort: 8080, PublicPort: 9008, Type: 'tcp' },
        ],
        '192.168.50.129',
      ),
    ).toBe('http://192.168.50.129:9008');
  });

  it('忽略 UDP 与仅回环地址的映射', () => {
    expect(
      resolveContainerWebUrl(
        [
          { IP: '0.0.0.0', PrivatePort: 6881, PublicPort: 16521, Type: 'udp' },
          { IP: '127.0.0.1', PrivatePort: 8080, PublicPort: 8081, Type: 'tcp' },
          { IP: '0.0.0.0', PrivatePort: 3000, PublicPort: 22150, Type: 'tcp' },
        ],
        '192.168.50.129',
      ),
    ).toBe('http://192.168.50.129:22150');
  });

  it('没有已发布 TCP 端口或缺少主机名时返回 null', () => {
    expect(resolveContainerWebUrl(undefined, '192.168.50.129')).toBeNull();
    expect(
      resolveContainerWebUrl(
        [{ PrivatePort: 5432, Type: 'tcp' }],
        '192.168.50.129',
      ),
    ).toBeNull();
    expect(
      resolveContainerWebUrl(
        [{ IP: '0.0.0.0', PrivatePort: 80, PublicPort: 8080, Type: 'tcp' }],
        undefined,
      ),
    ).toBeNull();
  });

  it('IPv6 主机名加方括号', () => {
    expect(
      resolveContainerWebUrl(
        [{ IP: '::', PrivatePort: 80, PublicPort: 8080, Type: 'tcp' }],
        'fd00::1',
      ),
    ).toBe('http://[fd00::1]:8080');
  });
});