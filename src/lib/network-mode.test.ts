import { describe, expect, it } from 'vitest';
import { getCardUrl } from '@/components/cards/card-url';
import type { Card } from '@/types';
import { isPrivateHostname, resolveAutoNetworkMode } from './network-mode';

const card = {
  internalUrl: 'http://192.168.50.1',
  externalUrl: 'https://router.example.com:19630',
} as Card;

describe('isPrivateHostname', () => {
  it.each([
    'localhost',
    'nas.local',
    '192.168.50.129',
    '10.0.0.2',
    '172.16.1.9',
    '172.31.255.1',
    '127.0.0.1',
    '::1',
    '[::1]',
  ])('识别内网地址 %s', (host) => {
    expect(isPrivateHostname(host)).toBe(true);
  });

  it.each([
    'lyq.chrun.top',
    '8.8.8.8',
    '172.32.0.1',
    '172.15.0.1',
    'example.com',
    '',
  ])('识别公网地址 %s', (host) => {
    expect(isPrivateHostname(host)).toBe(false);
  });
});

describe('resolveAutoNetworkMode', () => {
  it('内网 Host 自动走内网', () => {
    expect(resolveAutoNetworkMode('192.168.50.129')).toBe('internal');
    expect(resolveAutoNetworkMode('localhost')).toBe('internal');
  });

  it('公网域名/缺失 Host 回退外网', () => {
    expect(resolveAutoNetworkMode('lyq.chrun.top')).toBe('external');
    expect(resolveAutoNetworkMode(null)).toBe('external');
    expect(resolveAutoNetworkMode('')).toBe('external');
  });
});

describe('getCardUrl', () => {
  it('手动模式不受 Host 影响', () => {
    expect(getCardUrl(card, 'internal', 'lyq.chrun.top')).toBe(
      card.internalUrl,
    );
    expect(getCardUrl(card, 'external', '192.168.50.129')).toBe(
      card.externalUrl,
    );
  });

  it('自动模式按访问 Host 选择地址', () => {
    expect(getCardUrl(card, 'auto', '192.168.50.129')).toBe(card.internalUrl);
    expect(getCardUrl(card, 'auto', 'lyq.chrun.top')).toBe(card.externalUrl);
    expect(getCardUrl(card, 'auto')).toBe(card.externalUrl);
  });
});
