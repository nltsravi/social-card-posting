import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthenticatedUser, AuthService } from '../auth.service';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

@Injectable()
export class EncryptedAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const encryptedHeader = request.headers['x-encrypted-auth'];
    if (typeof encryptedHeader === 'string' && encryptedHeader.trim()) {
      const { uid } = this.authService.validateEncryptedCredentials(
        encryptedHeader.trim(),
      );
      request.user = { uid, authMethod: 'encrypted-header' };
      return true;
    }

    const authHeader = request.headers['authorization'];
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token) {
        const { uid } = await this.authService.verifyBearerToken(token);
        request.user = { uid, authMethod: 'bearer-jwt' };
        return true;
      }
    }

    throw new UnauthorizedException(
      'Missing authentication. Provide X-Encrypted-Auth header or Authorization: Bearer <token>',
    );
  }
}
