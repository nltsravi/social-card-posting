import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { CryptoService } from './crypto.service';

export interface DecryptedCredentialsPayload {
  uid: string;
  pwd: string;
  ts?: number;
}

export interface AuthenticatedUser {
  uid: string;
  authMethod: 'encrypted-header' | 'bearer-jwt';
}

@Injectable()
export class AuthService {
  private readonly expectedUid: string;
  private readonly expectedPwdHash: string;
  private readonly expectedPwdPlain: string;
  private readonly timestampToleranceMs: number;
  private readonly jwtExpiresIn: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly cryptoService: CryptoService,
    private readonly jwtService: JwtService,
  ) {
    this.expectedUid = this.configService.get<string>('AUTH_UID') || '';
    this.expectedPwdHash =
      this.configService.get<string>('AUTH_PWD_HASH') || '';
    this.expectedPwdPlain = this.configService.get<string>('AUTH_PWD') || '';
    const toleranceSec = Number(
      this.configService.get<string>('AUTH_TIMESTAMP_TOLERANCE_SECONDS') ||
        '300',
    );
    this.timestampToleranceMs =
      (Number.isFinite(toleranceSec) ? toleranceSec : 300) * 1000;
    this.jwtExpiresIn =
      this.configService.get<string>('JWT_EXPIRES_IN') || '1h';
  }

  validateEncryptedCredentials(encryptedToken: string): { uid: string } {
    const payload =
      this.cryptoService.decryptJson<DecryptedCredentialsPayload>(
        encryptedToken,
      );

    if (
      !payload ||
      typeof payload.uid !== 'string' ||
      typeof payload.pwd !== 'string' ||
      !payload.uid.trim() ||
      !payload.pwd
    ) {
      throw new UnauthorizedException(
        'Decrypted credentials must include valid uid and pwd',
      );
    }

    if (payload.ts !== undefined) {
      const tsNum = Number(payload.ts);
      if (!Number.isFinite(tsNum)) {
        throw new UnauthorizedException('Invalid credential timestamp');
      }
      // Support timestamps provided in either seconds or milliseconds
      const tsMs = tsNum < 1e12 ? tsNum * 1000 : tsNum;
      const drift = Math.abs(Date.now() - tsMs);
      if (drift > this.timestampToleranceMs) {
        throw new UnauthorizedException(
          'Encrypted credentials have expired (timestamp outside allowed window)',
        );
      }
    }

    if (!this.expectedUid) {
      throw new UnauthorizedException('Server authentication is not configured');
    }

    const uidMatches = this.cryptoService.timingSafeEqualString(
      payload.uid,
      this.expectedUid,
    );

    let pwdMatches = false;
    if (this.expectedPwdHash) {
      pwdMatches = this.cryptoService.verifyPassword(
        payload.pwd,
        this.expectedPwdHash,
      );
    } else if (this.expectedPwdPlain) {
      pwdMatches = this.cryptoService.timingSafeEqualString(
        payload.pwd,
        this.expectedPwdPlain,
      );
    }

    if (!uidMatches || !pwdMatches) {
      throw new UnauthorizedException('Invalid uid or pwd');
    }

    return { uid: payload.uid };
  }

  async loginWithEncryptedCredentials(encryptedCredentials: string): Promise<{
    accessToken: string;
    tokenType: 'Bearer';
    expiresIn: string;
    uid: string;
  }> {
    const { uid } = this.validateEncryptedCredentials(encryptedCredentials);
    const accessToken = await this.jwtService.signAsync({
      sub: uid,
      uid,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.jwtExpiresIn,
      uid,
    };
  }

  async verifyBearerToken(token: string): Promise<{ uid: string }> {
    try {
      const decoded = await this.jwtService.verifyAsync<{
        sub: string;
        uid: string;
      }>(token);
      if (!decoded?.uid) {
        throw new UnauthorizedException('Invalid bearer token payload');
      }
      return { uid: decoded.uid };
    } catch {
      throw new UnauthorizedException('Invalid or expired bearer token');
    }
  }
}
