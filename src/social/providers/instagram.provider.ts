import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import {
  FeedPostInput,
  PlatformResult,
  StatusPostInput,
} from '../interfaces/social-platform.interface';

@Injectable()
export class InstagramProvider {
  private readonly logger = new Logger(InstagramProvider.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  private getGraphBaseUrl(): string {
    const version =
      this.configService.get<string>('META_GRAPH_API_VERSION') || 'v21.0';
    return `https://graph.facebook.com/${version}`;
  }

  async publishPost(input: FeedPostInput): Promise<PlatformResult> {
    const dryRun =
      input.dryRun ?? this.configService.get<string>('DRY_RUN') === 'true';

    if (dryRun) {
      this.logger.log(
        `[DRY_RUN] Instagram post simulated for ${input.imageUrl}`,
      );
      return {
        platform: 'instagram',
        action: 'feed_post',
        success: true,
        simulated: true,
        postId: `ig_post_sim_${Date.now()}`,
        details: {
          imageUrl: input.imageUrl,
          captionPreview: input.text.slice(0, 120),
        },
      };
    }

    const igAccountId = this.configService.get<string>('INSTAGRAM_ACCOUNT_ID');
    const accessToken = this.configService.get<string>(
      'INSTAGRAM_ACCESS_TOKEN',
    );

    if (!igAccountId || !accessToken) {
      return {
        platform: 'instagram',
        action: 'feed_post',
        success: false,
        error:
          'Instagram credentials missing (INSTAGRAM_ACCOUNT_ID and INSTAGRAM_ACCESS_TOKEN are required)',
      };
    }

    try {
      // Step 1: Create Instagram media container
      const containerResp = await firstValueFrom(
        this.httpService.post(
          `${this.getGraphBaseUrl()}/${igAccountId}/media`,
          {
            image_url: input.imageUrl,
            caption: input.text,
            access_token: accessToken,
          },
        ),
      );

      const creationId = containerResp.data?.id;
      if (!creationId) {
        throw new Error('Instagram media container did not return creation_id');
      }

      // Step 2: Publish the media container
      const publishResp = await firstValueFrom(
        this.httpService.post(
          `${this.getGraphBaseUrl()}/${igAccountId}/media_publish`,
          {
            creation_id: creationId,
            access_token: accessToken,
          },
        ),
      );

      return {
        platform: 'instagram',
        action: 'feed_post',
        success: true,
        postId: publishResp.data?.id,
        details: { creationId },
      };
    } catch (err: any) {
      const message =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Unknown Instagram API error';
      this.logger.error(`Instagram publishPost failed: ${message}`);
      return {
        platform: 'instagram',
        action: 'feed_post',
        success: false,
        error: message,
      };
    }
  }

  async publishStory(input: StatusPostInput): Promise<PlatformResult> {
    const dryRun =
      input.dryRun ?? this.configService.get<string>('DRY_RUN') === 'true';

    if (dryRun) {
      this.logger.log(
        `[DRY_RUN] Instagram story/status simulated for ${input.imageUrl}`,
      );
      return {
        platform: 'instagram',
        action: 'story_status',
        success: true,
        simulated: true,
        postId: `ig_story_sim_${Date.now()}`,
        details: {
          imageUrl: input.imageUrl,
        },
      };
    }

    const igAccountId = this.configService.get<string>('INSTAGRAM_ACCOUNT_ID');
    const accessToken = this.configService.get<string>(
      'INSTAGRAM_ACCESS_TOKEN',
    );

    if (!igAccountId || !accessToken) {
      return {
        platform: 'instagram',
        action: 'story_status',
        success: false,
        error:
          'Instagram credentials missing (INSTAGRAM_ACCOUNT_ID and INSTAGRAM_ACCESS_TOKEN are required)',
      };
    }

    try {
      // Step 1: Create Instagram STORIES media container
      const containerResp = await firstValueFrom(
        this.httpService.post(
          `${this.getGraphBaseUrl()}/${igAccountId}/media`,
          {
            image_url: input.imageUrl,
            media_type: 'STORIES',
            access_token: accessToken,
          },
        ),
      );

      const creationId = containerResp.data?.id;
      if (!creationId) {
        throw new Error(
          'Instagram story container did not return creation_id',
        );
      }

      // Step 2: Publish the story container
      const publishResp = await firstValueFrom(
        this.httpService.post(
          `${this.getGraphBaseUrl()}/${igAccountId}/media_publish`,
          {
            creation_id: creationId,
            access_token: accessToken,
          },
        ),
      );

      return {
        platform: 'instagram',
        action: 'story_status',
        success: true,
        postId: publishResp.data?.id,
        details: { creationId },
      };
    } catch (err: any) {
      const message =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Unknown Instagram Story API error';
      this.logger.error(`Instagram publishStory failed: ${message}`);
      return {
        platform: 'instagram',
        action: 'story_status',
        success: false,
        error: message,
      };
    }
  }
}
