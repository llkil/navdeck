import { constants, generateKeyPairSync, privateDecrypt } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  encryptLuckyLoginPayload,
  formatLuckyWafCategory,
  normalizeLuckyWafBaseUrl,
  parseLoginLog,
  parseWafLog,
} from './lucky-waf';

describe('Lucky WAF 日志解析', () => {
  it('按 120 字节分块 RSA 加密登录载荷，解密拼接后与原文一致', () => {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const payload = JSON.stringify({
      account: 'woniu',
      password: '密码测试-password-123456',
      twoFA: '',
      challengeId: 'challenge-id-abcdef',
      nonce: 'nonce-1234567890',
    });
    expect(Buffer.byteLength(payload, 'utf8')).toBeGreaterThan(120);
    const cipherText = encryptLuckyLoginPayload(publicKey, payload);
    const blocks = cipherText.split('.');
    expect(blocks.length).toBeGreaterThan(1);
    const decrypted = blocks
      .map((block) =>
        privateDecrypt(
          { key: privateKey, padding: constants.RSA_PKCS1_PADDING },
          Buffer.from(block, 'base64'),
        ).toString('utf8'),
      )
      .join('');
    expect(decrypted).toBe(payload);
  });

  it('解析结构化 WAF 拦截记录', () => {
    const parsed = parseWafLog(
      {
        seq: '8',
        tsMs: 1798041760012,
        time: '2026-12-24T00:02:40.01217174+08:00',
        stream: 'webservice_rule_corazawaf:wZ9uYakmR9fqCFTt',
        level: 'warn',
        msg: '{"event":"web.waf.completed"}',
        fields: {
          action: 'block',
          attackCategory: 'sqli',
          clientIP: '192.168.50.1',
          event: 'web.waf.completed',
          host: 'zs.chrun.top:19630',
          message: 'SQL Injection Attack Detected via libinjection',
          method: 'get',
          path: '/',
          severity: 'critical',
          statusCode: 403,
        },
      },
      '极空间',
    );
    expect(parsed).not.toBeNull();
    expect(parsed?.action).toBe('block');
    expect(parsed?.category).toBe('sqli');
    expect(parsed?.clientIP).toBe('192.168.50.1');
    expect(parsed?.method).toBe('GET');
    expect(parsed?.path).toBe('/');
    expect(parsed?.statusCode).toBe(403);
    expect(parsed?.ruleName).toBe('极空间');
    expect(parsed?.id).toBe('webservice_rule_corazawaf:wZ9uYakmR9fqCFTt:8');
  });

  it('忽略 Coraza 模块启动等非拦截日志', () => {
    const parsed = parseWafLog(
      {
        seq: '1',
        tsMs: 1797735621031,
        stream: 'coraza_module',
        level: 'info',
        msg: 'InstanceInitializationSuccess [防护]',
      },
      'CorazaWAF',
    );
    expect(parsed).toBeNull();
  });

  it('解析后台登录成功 / 失败日志并提取 IP', () => {
    const success = parseLoginLog(
      {
        seq: '259',
        tsMs: 1798160384869,
        time: '2026-12-25T08:59:44.869198626+08:00',
        stream: 'lucky',
        level: 'info',
        msg: '[客户端 IP：10.126.126.42] 管理员后台登录成功。',
      },
      '',
    );
    expect(success).toMatchObject({
      ip: '10.126.126.42',
      success: true,
      message: '管理员后台登录成功。',
    });

    const failed = parseLoginLog(
      {
        seq: '253',
        tsMs: 1798160237463,
        time: '2026-12-25T08:57:17.463350932+08:00',
        stream: 'lucky',
        level: 'warn',
        msg: '[客户端 IP：10.126.126.42] 登录失败，加密登录请求无效。原因：缺少短期登录会话凭据',
      },
      '',
    );
    expect(failed).toMatchObject({
      ip: '10.126.126.42',
      success: false,
    });
    expect(failed?.message.startsWith('登录失败')).toBe(true);
  });

  it('归一化后台地址与攻击类型文案', () => {
    expect(normalizeLuckyWafBaseUrl(' https://192.168.50.129:3601/// ')).toBe(
      'https://192.168.50.129:3601',
    );
    expect(() => normalizeLuckyWafBaseUrl('ftp://example.com')).toThrow();
    expect(formatLuckyWafCategory('sqli')).toBe('SQL 注入');
    expect(formatLuckyWafCategory('xss')).toBe('XSS 跨站');
    expect(formatLuckyWafCategory('unknown')).toBe('异常请求');
  });
});
