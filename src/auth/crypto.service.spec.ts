import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CryptoService } from './crypto.service';

describe('CryptoService', () => {
  let service: CryptoService;

  beforeEach(() => {
    const configService = {
      get: (key: string) =>
        key === 'AUTH_ENCRYPTION_KEY'
          ? '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
          : undefined,
    } as unknown as ConfigService;

    service = new CryptoService(configService);
  });

  it('encrypts and decrypts JSON payloads with AES-256-GCM', () => {
    const payload = { uid: 'admin', pwd: 'secret', ts: Date.now() };
    const token = service.encryptJson(payload);

    expect(token.split('.')).toHaveLength(3);
    const decrypted = service.decryptJson<typeof payload>(token);
    expect(decrypted).toEqual(payload);
  });

  it('rejects tampered ciphertext', () => {
    const token = service.encryptJson({ uid: 'admin', pwd: 'secret' });
    const parts = token.split('.');
    parts[2] = parts[2].slice(0, -2) + 'AA';
    const tampered = parts.join('.');

    expect(() => service.decryptJson(tampered)).toThrow(UnauthorizedException);
  });

  it('hashes and verifies passwords with scrypt', () => {
    const hash = service.hashPassword('MyStrongPwd!123');
    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(service.verifyPassword('MyStrongPwd!123', hash)).toBe(true);
    expect(service.verifyPassword('WrongPassword', hash)).toBe(false);
  });
});
