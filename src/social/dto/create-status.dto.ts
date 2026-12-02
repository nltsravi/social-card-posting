import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  StatusPlatform,
  WhatsAppMode,
} from '../interfaces/social-platform.interface';

export const STATUS_PLATFORMS: StatusPlatform[] = [
  'instagram',
  'facebook',
  'whatsapp',
];

export const WHATSAPP_MODES: WhatsAppMode[] = ['status', 'message'];

export class CreateStatusDto {
  @ApiProperty({
    description:
      'Publicly accessible HTTPS/HTTP URL of the image to set as Story / Status',
    example: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb',
  })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  imageUrl: string;

  @ApiPropertyOptional({
    description: 'Optional caption/text (used for WhatsApp status or message)',
    example: 'Check out our latest update!',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  text?: string;

  @ApiPropertyOptional({
    description:
      'Target platforms for Story / Status. Defaults to all three: instagram, facebook, whatsapp.',
    enum: STATUS_PLATFORMS,
    isArray: true,
    default: STATUS_PLATFORMS,
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(STATUS_PLATFORMS, { each: true })
  platforms?: StatusPlatform[];

  @ApiPropertyOptional({
    description:
      'Target WhatsApp phone number in international format (e.g., +15551234567 or 15551234567)',
    example: '+15551234567',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[1-9]\d{6,14}$/, {
    message:
      'whatsappNumber must be a valid international phone number (7-15 digits, optional leading +)',
  })
  whatsappNumber?: string;

  @ApiPropertyOptional({
    description:
      'WhatsApp delivery mode: "status" (WhatsApp Status via gateway) or "message" (Official WhatsApp Cloud API image message)',
    enum: WHATSAPP_MODES,
  })
  @IsOptional()
  @IsIn(WHATSAPP_MODES)
  whatsappMode?: WhatsAppMode;

  @ApiPropertyOptional({
    description:
      'Override DRY_RUN env setting for this request (true = simulate without calling live social APIs)',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}
