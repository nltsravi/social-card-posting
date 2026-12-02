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
  MaxLength,
} from 'class-validator';
import { FeedPlatform } from '../interfaces/social-platform.interface';

export const FEED_PLATFORMS: FeedPlatform[] = [
  'linkedin',
  'instagram',
  'facebook',
];

export class CreatePostDto {
  @ApiProperty({
    description: 'Post text / caption to publish with the image',
    example: 'Excited to launch our new product today! #launch #innovation',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  text: string;

  @ApiProperty({
    description: 'Publicly accessible HTTPS/HTTP URL of the image to post',
    example: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb',
  })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  imageUrl: string;

  @ApiPropertyOptional({
    description:
      'Target platforms for the feed post. Defaults to all three: linkedin, instagram, facebook.',
    enum: FEED_PLATFORMS,
    isArray: true,
    default: FEED_PLATFORMS,
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(FEED_PLATFORMS, { each: true })
  platforms?: FeedPlatform[];

  @ApiPropertyOptional({
    description:
      'Override DRY_RUN env setting for this request (true = simulate without calling live social APIs)',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}
