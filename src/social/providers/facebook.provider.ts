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
export class FacebookProvider {
  private readonly logger = new Logger(FacebookProvider.name);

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
      this.logger.log(`[DRY_RUN] Facebook post simulated for ${input.imageUrl}`);
      return {
        platform: 'facebook',
        action: 'feed_post',
        success: true,
        simulated: true,
        postId: `fb_post_sim_${Date.now()}`,
        details: {
          imageUrl: input.imageUrl,
          textPreview: input.text.slice(0, 120),
        },
      };
    }

    const pageId = this.configService.get<string>('FACEBOOK_PAGE_ID');
    const accessToken = this.configService.get<string>(
      'FACEBOOK_PAGE_ACCESS_TOKEN',
    );

    if (!pageId || !accessToken) {
      return {
        platform: 'facebook',
        action: 'feed_post',
        success: false,
        error:
          'Facebook credentials missing (FACEBOOK_PAGE_ID and FACEBOOK_PAGE_ACCESS_TOKEN are required)',
      };
    }

    try {
      const response = await firstValueFrom(
        this.httpService.post(`${this.getGraphBaseUrl()}/${pageId}/photos`, {
          url: input.imageUrl,
          message: input.text,
          published: true,
          access_token: accessToken,
        }),
      );

      return {
        platform: 'facebook',
        action: 'feed_post',
        success: true,
        postId: response.data?.post_id || response.data?.id,
        details: { photoId: response.data?.id },
      };
    } catch (err: any) {
      const message =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Unknown Facebook API error';
      this.logger.error(`Facebook publishPost failed: ${message}`);
      return {
        platform: 'facebook',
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
        `[DRY_RUN] Facebook story/status simulated for ${input.imageUrl}`,
      );
      return {
        platform: 'facebook',
        action: 'story_status',
        success: true,
        simulated: true,
        postId: `fb_story_sim_${Date.now()}`,
        details: {
          imageUrl: input.imageUrl,
        },
      };
    }

    const pageId = this.configService.get<string>('FACEBOOK_PAGE_ID');
    const accessToken = this.configService.get<string>(
      'FACEBOOK_PAGE_ACCESS_TOKEN',
    );

    if (!pageId || !accessToken) {
      return {
        platform: 'facebook',
        action: 'story_status',
        success: false,
        error:
          'Facebook credentials missing (FACEBOOK_PAGE_ID and FACEBOOK_PAGE_ACCESS_TOKEN are required)',
      };
    }

    try {
      // Step 1: Upload unpublished photo to the Facebook Page
      const uploadResp = await firstValueFrom(
        this.httpService.post(`${this.getGraphBaseUrl()}/${pageId}/photos`, {
          url: input.imageUrl,
          published: false,
          access_token: accessToken,
        }),
      );

      const photoId = uploadResp.data?.id;
      if (!photoId) {
        throw new Error('Facebook photo upload did not return photo id');
      }

      // Step 2: Publish the uploaded photo as a Facebook Page Story
      const storyResp = await firstValueFrom(
        this.httpService.post(
          `${this.getGraphBaseUrl()}/${pageId}/photo_stories`,
          {
            photo_id: photoId,
            access_token: accessToken,
          },
        ),
      );

      return {
        platform: 'facebook',
        action: 'story_status',
        success: true,
        postId: storyResp.data?.post_id || photoId,
        details: { photoId, success: storyResp.data?.success },
      };
    } catch (err: any) {
      const message =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Unknown Facebook Story API error';
      this.logger.error(`Facebook publishStory failed: ${message}`);
      return {
        platform: 'facebook',
        action: 'story_status',
        success: false,
        error: message,
      };
    }
  }
}
