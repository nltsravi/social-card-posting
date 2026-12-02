import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const SCRYPT_KEY_LENGTH = 64;

@Injectable()
export class CryptoService {
  private readonly logger = new Logger(CryptoService.name);
  private readonly encryptionKey: Buffer;

  constructor(private readonly configService: ConfigService) {
    const rawKey = this.configService.get<string>('AUTH_ENCRYPTION_KEY') || '';
    if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
      this.encryptionKey = Buffer.from(rawKey, 'hex');
    } else if (rawKey.length > 0) {
      this.logger.warn(
        'AUTH_ENCRYPTION_KEY is not a 64-char hex string; deriving a 32-byte key via SHA-256.',
      );
      this.encryptionKey = crypto.createHash('sha256').update(rawKey).digest();
    } else {
      throw new Error(
        'AUTH_ENCRYPTION_KEY must be configured in environment variables.',
      );
    }
  }

  encryptJson(payload: Record<string, unknown>): string {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, this.encryptionKey, iv);
    const plaintext = JSON.stringify(payload);

    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return [
      iv.toString('base64url'),
      authTag.toString('base64url'),
      encrypted.toString('base64url'),
    ].join('.');
  }

  decryptJson<T = Record<string, unknown>>(token: string): T {
    if (!token || typeof token !== 'string') {
      throw new UnauthorizedException('Invalid encrypted credentials token');
    }

    const parts = token.trim().split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException(
        'Malformed encrypted credentials format (expected iv.authTag.ciphertext)',
      );
    }

    try {
      const [ivB64, authTagB64, ciphertextB64] = parts;
      const iv = Buffer.from(ivB64, 'base64url');
      const authTag = Buffer.from(authTagB64, 'base64url');
      const ciphertext = Buffer.from(ciphertextB64, 'base64url');

      if (iv.length !== IV_LENGTH || authTag.length !== 16) {
        throw new Error('Invalid IV or authTag length');
      }

      const decipher = crypto.createDecipheriv(
        ALGORITHM,
        this.encryptionKey,
        iv,
      );
      decipher.setAuthTag(authTag);

      const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]).toString('utf8');

      return JSON.parse(decrypted) as T;
    } catch {
      throw new UnauthorizedException(
        'Failed to decrypt credentials (invalid key, tampered payload, or malformed data)',
      );
    }
  }

  hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto
      .scryptSync(password, salt, SCRYPT_KEY_LENGTH)
      .toString('hex');
    return `scrypt:${salt}:${derived}`;
  }

  verifyPassword(password: string, storedHash: string): boolean {
    const parts = storedHash.split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
      return false;
    }

    const [, salt, originalHex] = parts;
    const derivedBuffer = crypto.scryptSync(password, salt, SCRYPT_KEY_LENGTH);
    const originalBuffer = Buffer.from(originalHex, 'hex');

    if (derivedBuffer.length !== originalBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(derivedBuffer, originalBuffer);
  }

  timingSafeEqualString(a: string, b: string): boolean {
    const hashA = crypto.createHash('sha256').update(a).digest();
    const hashB = crypto.createHash('sha256').update(b).digest();
    return crypto.timingSafeEqual(hashA, hashB);
  }
}
