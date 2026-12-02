import { Injectable } from '@nestjs/common';
import { CreatePostDto, FEED_PLATFORMS } from './dto/create-post.dto';
import { CreateStatusDto, STATUS_PLATFORMS } from './dto/create-status.dto';
import { PublishAllDto } from './dto/publish-all.dto';
import {
  FeedPlatform,
  PlatformResult,
  StatusPlatform,
} from './interfaces/social-platform.interface';
import { FacebookProvider } from './providers/facebook.provider';
import { InstagramProvider } from './providers/instagram.provider';
import { LinkedInProvider } from './providers/linkedin.provider';
import { WhatsAppProvider } from './providers/whatsapp.provider';

export interface SocialBatchResponse {
  timestamp: string;
  summary: {
    total: number;
    succeeded: number;
    failed: number;
  };
  results: PlatformResult[];
}

@Injectable()
export class SocialService {
  constructor(
    private readonly linkedInProvider: LinkedInProvider,
    private readonly instagramProvider: InstagramProvider,
    private readonly facebookProvider: FacebookProvider,
    private readonly whatsAppProvider: WhatsAppProvider,
  ) {}

  async createPosts(dto: CreatePostDto): Promise<SocialBatchResponse> {
    const targets: FeedPlatform[] =
      dto.platforms && dto.platforms.length > 0
        ? dto.platforms
        : FEED_PLATFORMS;

    const tasks = targets.map((platform) => {
      const payload = {
        text: dto.text,
        imageUrl: dto.imageUrl,
        dryRun: dto.dryRun,
      };
      switch (platform) {
        case 'linkedin':
          return this.linkedInProvider.publishPost(payload);
        case 'instagram':
          return this.instagramProvider.publishPost(payload);
        case 'facebook':
          return this.facebookProvider.publishPost(payload);
      }
    });

    const results = await Promise.all(tasks);
    return this.buildBatchResponse(results);
  }

  async createStatuses(dto: CreateStatusDto): Promise<SocialBatchResponse> {
    const targets: StatusPlatform[] =
      dto.platforms && dto.platforms.length > 0
        ? dto.platforms
        : STATUS_PLATFORMS;

    const tasks = targets.map((platform) => {
      const payload = {
        imageUrl: dto.imageUrl,
        text: dto.text,
        whatsappNumber: dto.whatsappNumber,
        whatsappMode: dto.whatsappMode,
        dryRun: dto.dryRun,
      };
      switch (platform) {
        case 'instagram':
          return this.instagramProvider.publishStory(payload);
        case 'facebook':
          return this.facebookProvider.publishStory(payload);
        case 'whatsapp':
          return this.whatsAppProvider.publishStatusOrMessage(payload);
      }
    });

    const results = await Promise.all(tasks);
    return this.buildBatchResponse(results);
  }

  async publishAll(dto: PublishAllDto): Promise<{
    timestamp: string;
    posts: SocialBatchResponse;
    statuses: SocialBatchResponse;
  }> {
    const [posts, statuses] = await Promise.all([
      this.createPosts({
        text: dto.text,
        imageUrl: dto.imageUrl,
        platforms: dto.feedPlatforms,
        dryRun: dto.dryRun,
      }),
      this.createStatuses({
        imageUrl: dto.imageUrl,
        text: dto.text,
        platforms: dto.statusPlatforms,
        whatsappNumber: dto.whatsappNumber,
        whatsappMode: dto.whatsappMode,
        dryRun: dto.dryRun,
      }),
    ]);

    return {
      timestamp: new Date().toISOString(),
      posts,
      statuses,
    };
  }

  private buildBatchResponse(results: PlatformResult[]): SocialBatchResponse {
    const succeeded = results.filter((r) => r.success).length;
    return {
      timestamp: new Date().toISOString(),
      summary: {
        total: results.length,
        succeeded,
        failed: results.length - succeeded,
      },
      results,
    };
  }
}
