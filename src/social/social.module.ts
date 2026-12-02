import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { FacebookProvider } from './providers/facebook.provider';
import { InstagramProvider } from './providers/instagram.provider';
import { LinkedInProvider } from './providers/linkedin.provider';
import { WhatsAppProvider } from './providers/whatsapp.provider';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';

@Module({
  imports: [
    ConfigModule,
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
    }),
    AuthModule,
  ],
  controllers: [SocialController],
  providers: [
    LinkedInProvider,
    InstagramProvider,
    FacebookProvider,
    WhatsAppProvider,
    SocialService,
  ],
})
export class SocialModule {}
