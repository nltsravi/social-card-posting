import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import {
  PlatformResult,
  StatusPostInput,
  WhatsAppMode,
} from '../interfaces/social-platform.interface';

@Injectable()
export class WhatsAppProvider {
  private readonly logger = new Logger(WhatsAppProvider.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  private normalizeNumber(num?: string): string {
    if (!num) return '';
    return num.replace(/[^\d]/g, '');
  }

  async publishStatusOrMessage(
    input: StatusPostInput,
  ): Promise<PlatformResult> {
    const mode: WhatsAppMode =
      input.whatsappMode ||
      (this.configService.get<string>('WHATSAPP_MODE') as WhatsAppMode) ||
      'status';

    const targetNumber = this.normalizeNumber(
      input.whatsappNumber ||
        this.configService.get<string>('WHATSAPP_DEFAULT_NUMBER'),
    );

    const dryRun =
      input.dryRun ?? this.configService.get<string>('DRY_RUN') === 'true';

    if (dryRun) {
      this.logger.log(
        `[DRY_RUN] WhatsApp (${mode}) simulated for number=${targetNumber || 'default'} image=${input.imageUrl}`,
      );
      return {
        platform: 'whatsapp',
        action: mode === 'message' ? 'whatsapp_message' : 'whatsapp_status',
        success: true,
        simulated: true,
        postId: `wa_${mode}_sim_${Date.now()}`,
        details: {
          mode,
          whatsappNumber: targetNumber || 'configured-account',
          imageUrl: input.imageUrl,
          captionPreview: input.text?.slice(0, 120),
        },
      };
    }

    if (mode === 'message') {
      return this.sendCloudApiImageMessage(input, targetNumber);
    }
    return this.publishStatusViaGateway(input, targetNumber);
  }

  private async publishStatusViaGateway(
    input: StatusPostInput,
    targetNumber: string,
  ): Promise<PlatformResult> {
    const gatewayUrl = this.configService.get<string>(
      'WHATSAPP_STATUS_API_URL',
    );
    const gatewayToken = this.configService.get<string>(
      'WHATSAPP_STATUS_API_TOKEN',
    );

    if (!gatewayUrl || !gatewayToken) {
      return {
        platform: 'whatsapp',
        action: 'whatsapp_status',
        success: false,
        error:
          'WhatsApp Status gateway not configured (WHATSAPP_STATUS_API_URL and WHATSAPP_STATUS_API_TOKEN are required; note that Meta official Cloud API does not expose a public WhatsApp Status endpoint—use a WhatsApp Status gateway such as Whapi.cloud/Evolution API or set whatsappMode="message" for Meta Cloud API)',
      };
    }

    try {
      const response = await firstValueFrom(
        this.httpService.post(
          gatewayUrl,
          {
            media: input.imageUrl,
            caption: input.text || '',
            ...(targetNumber ? { number: targetNumber } : {}),
          },
          {
            headers: {
              Authorization: `Bearer ${gatewayToken}`,
              'Content-Type': 'application/json',
            },
          },
        ),
      );

      return {
        platform: 'whatsapp',
        action: 'whatsapp_status',
        success: true,
        postId:
          response.data?.id ||
          response.data?.message?.id ||
          `wa_status_${Date.now()}`,
        details: {
          whatsappNumber: targetNumber || 'configured-account',
          response: response.data,
        },
      };
    } catch (err: any) {
      const message =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Unknown WhatsApp Status gateway error';
      this.logger.error(`WhatsApp publishStatusViaGateway failed: ${message}`);
      return {
        platform: 'whatsapp',
        action: 'whatsapp_status',
        success: false,
        error: message,
      };
    }
  }

  private async sendCloudApiImageMessage(
    input: StatusPostInput,
    targetNumber: string,
  ): Promise<PlatformResult> {
    const phoneNumberId = this.configService.get<string>(
      'WHATSAPP_PHONE_NUMBER_ID',
    );
    const accessToken = this.configService.get<string>('WHATSAPP_ACCESS_TOKEN');
    const apiVersion =
      this.configService.get<string>('META_GRAPH_API_VERSION') || 'v21.0';

    if (!phoneNumberId || !accessToken) {
      return {
        platform: 'whatsapp',
        action: 'whatsapp_message',
        success: false,
        error:
          'WhatsApp Cloud API credentials missing (WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN are required)',
      };
    }

    if (!targetNumber) {
      return {
        platform: 'whatsapp',
        action: 'whatsapp_message',
        success: false,
        error:
          'whatsappNumber is required (or set WHATSAPP_DEFAULT_NUMBER in .env) when whatsappMode="message"',
      };
    }

    try {
      const response = await firstValueFrom(
        this.httpService.post(
          `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
          {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: targetNumber,
            type: 'image',
            image: {
              link: input.imageUrl,
              ...(input.text ? { caption: input.text } : {}),
            },
          },
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
          },
        ),
      );

      return {
        platform: 'whatsapp',
        action: 'whatsapp_message',
        success: true,
        postId: response.data?.messages?.[0]?.id,
        details: {
          whatsappNumber: targetNumber,
        },
      };
    } catch (err: any) {
      const message =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Unknown WhatsApp Cloud API error';
      this.logger.error(`WhatsApp sendCloudApiImageMessage failed: ${message}`);
      return {
        platform: 'whatsapp',
        action: 'whatsapp_message',
        success: false,
        error: message,
      };
    }
  }
}
