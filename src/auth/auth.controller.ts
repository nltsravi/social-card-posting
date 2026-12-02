import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { EncryptedLoginDto } from './dto/login.dto';
import {
  AuthenticatedRequest,
  EncryptedAuthGuard,
} from './guards/encrypted-auth.guard';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Authenticate using AES-256-GCM encrypted uid & pwd and obtain a Bearer JWT',
  })
  @ApiResponse({ status: 200, description: 'Authentication successful' })
  @ApiResponse({ status: 401, description: 'Invalid or tampered credentials' })
  async login(@Body() dto: EncryptedLoginDto) {
    return this.authService.loginWithEncryptedCredentials(
      dto.encryptedCredentials,
    );
  }

  @Get('verify')
  @UseGuards(EncryptedAuthGuard)
  @ApiBearerAuth('bearer-jwt')
  @ApiHeader({
    name: 'X-Encrypted-Auth',
    required: false,
    description:
      'Alternative to Bearer JWT: AES-256-GCM encrypted { uid, pwd, ts }',
  })
  @ApiOperation({
    summary: 'Verify current Bearer JWT or X-Encrypted-Auth header',
  })
  @ApiResponse({ status: 200, description: 'Authenticated user info' })
  verify(@Req() req: AuthenticatedRequest) {
    return {
      authenticated: true,
      user: req.user,
    };
  }
}
