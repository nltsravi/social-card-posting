import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { EncryptedAuthGuard } from '../auth/guards/encrypted-auth.guard';
import { CreatePostDto } from './dto/create-post.dto';
import { CreateStatusDto } from './dto/create-status.dto';
import { PublishAllDto } from './dto/publish-all.dto';
import { SocialService } from './social.service';

@ApiTags('Social Publishing')
@ApiBearerAuth('bearer-jwt')
@ApiHeader({
  name: 'X-Encrypted-Auth',
  required: false,
  description:
    'Alternative to Bearer JWT: AES-256-GCM encrypted JSON { uid, pwd, ts }',
})
@UseGuards(EncryptedAuthGuard)
@Controller('social')
export class SocialController {
  constructor(private readonly socialService: SocialService) {}

  @Post('posts')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Post an image (by URL) and text to LinkedIn, Instagram, and Facebook',
  })
  @ApiResponse({
    status: 200,
    description: 'Per-platform publishing results',
  })
  async createPosts(@Body() dto: CreatePostDto) {
    return this.socialService.createPosts(dto);
  }

  @Post('status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Set Story / Status on Instagram, Facebook, and WhatsApp number (image by URL)',
  })
  @ApiResponse({
    status: 200,
    description: 'Per-platform story/status publishing results',
  })
  async createStatuses(@Body() dto: CreateStatusDto) {
    return this.socialService.createStatuses(dto);
  }

  @Post('publish-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Publish feed posts (LinkedIn, Instagram, Facebook) AND set statuses/stories (Instagram, Facebook, WhatsApp) in one JSON request',
  })
  @ApiResponse({
    status: 200,
    description: 'Combined feed post and story/status results',
  })
  async publishAll(@Body() dto: PublishAllDto) {
    return this.socialService.publishAll(dto);
  }
}
