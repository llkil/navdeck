import { describe, expect, it } from 'vitest';
import {
  classifyIp,
  normalizeIp,
  parseVpnCidrs,
  parseZxincLocation,
} from './ip-location';

describe('ip-location', () => {
  it('normalizes IPv4-mapped IPv6 and brackets', () => {
    expect(normalizeIp('::ffff:192.168.1.10')).toBe('192.168.1.10');
    expect(normalizeIp('[2408:8000::1]')).toBe('2408:8000::1');
    expect(normalizeIp('  10.0.0.1 ')).toBe('10.0.0.1');
  });

  it('classifies private, VPN and public IPv4', () => {
    expect(classifyIp('192.168.50.129').kind).toBe('private');
    expect(classifyIp('172.31.0.2').kind).toBe('private');
    expect(classifyIp('10.126.126.42').kind).toBe('private');
    expect(classifyIp('10.8.0.5').kind).toBe('vpn');
    expect(classifyIp('100.100.1.2').kind).toBe('vpn');
    expect(classifyIp('58.57.152.221').kind).toBe('public');
    expect(classifyIp('8.8.8.8').kind).toBe('public');
    expect(classifyIp('not-an-ip').kind).toBe('invalid');
  });

  it('supports extra VPN CIDRs and ignores invalid entries', () => {
    const cidrs = parseVpnCidrs('10.126.126.0/24, bad-cidr；10.0.0.0/8');
    expect(classifyIp('10.126.126.42', cidrs).kind).toBe('vpn');
    expect(classifyIp('10.1.2.3', cidrs).kind).toBe('vpn');
    // 未在自定义列表里的私网地址仍算内网
    expect(classifyIp('192.168.1.1', cidrs).kind).toBe('private');
    // 公网不受影响
    expect(classifyIp('58.57.152.221', cidrs).kind).toBe('public');
  });

  it('classifies IPv6 loopback / ULA as private and global as public', () => {
    expect(classifyIp('::1').kind).toBe('private');
    expect(classifyIp('fd7a:115c:a1e0::1').kind).toBe('private');
    expect(classifyIp('2408:8000::1').kind).toBe('public');
  });

  it('parses zxinc Chinese locations for domestic and overseas IPs', () => {
    expect(parseZxincLocation('中国–山东–东营', '中国–山东–东营 电信')).toBe(
      '山东·东营',
    );
    expect(
      parseZxincLocation('美国–加利福尼亚州–圣克拉拉', '美国–加利福尼亚州'),
    ).toBe('美国·加利福尼亚州');
    expect(parseZxincLocation('澳大利亚', '澳大利亚')).toBe('澳大利亚');
    expect(parseZxincLocation('局域网', '局域网')).toBeNull();
    expect(parseZxincLocation('', '')).toBeNull();
  });
});
