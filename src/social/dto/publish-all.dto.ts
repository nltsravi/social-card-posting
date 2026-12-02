import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  FeedPlatform,
  StatusPlatform,
  WhatsAppMode,
} from '../interfaces/social-platform.interface';
import { FEED_PLATFORMS } from './create-post.dto';
import { STATUS_PLATFORMS, WHATSAPP_MODES } from './create-status.dto';

export class PublishAllDto {
  @ApiProperty({
    description: 'Post text / caption',
    example: 'New release is live now!',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  text: string;

  @ApiProperty({
    description: 'Publicly accessible HTTPS/HTTP URL of the image',
    example: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb',
  })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  imageUrl: string;

  @ApiPropertyOptional({
    description: 'Platforms for feed posts (defaults to linkedin, instagram, facebook)',
    enum: FEED_PLATFORMS,
    isArray: true,
    default: FEED_PLATFORMS,
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(FEED_PLATFORMS, { each: true })
  feedPlatforms?: FeedPlatform[];

  @ApiPropertyOptional({
    description: 'Platforms for stories/statuses (defaults to instagram, facebook, whatsapp)',
    enum: STATUS_PLATFORMS,
    isArray: true,
    default: STATUS_PLATFORMS,
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(STATUS_PLATFORMS, { each: true })
  statusPlatforms?: StatusPlatform[];

  @ApiPropertyOptional({
    description: 'Target WhatsApp phone number in international format',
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
    description: 'WhatsApp mode: "status" or "message"',
    enum: WHATSAPP_MODES,
  })
  @IsOptional()
  @IsIn(WHATSAPP_MODES)
  whatsappMode?: WhatsAppMode;

  @ApiPropertyOptional({
    description: 'Override DRY_RUN env setting for this request',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}
