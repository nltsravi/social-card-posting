import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import {
  FeedPostInput,
  PlatformResult,
} from '../interfaces/social-platform.interface';

@Injectable()
export class LinkedInProvider {
  private readonly logger = new Logger(LinkedInProvider.name);
  private readonly baseUrl = 'https://api.linkedin.com';

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async publishPost(input: FeedPostInput): Promise<PlatformResult> {
    const dryRun =
      input.dryRun ?? this.configService.get<string>('DRY_RUN') === 'true';

    if (dryRun) {
      this.logger.log(`[DRY_RUN] LinkedIn post simulated for ${input.imageUrl}`);
      return {
        platform: 'linkedin',
        action: 'feed_post',
        success: true,
        simulated: true,
        postId: `urn:li:share:sim_${Date.now()}`,
        details: {
          imageUrl: input.imageUrl,
          textPreview: input.text.slice(0, 120),
        },
      };
    }

    const accessToken = this.configService.get<string>('LINKEDIN_ACCESS_TOKEN');
    const authorUrn = this.configService.get<string>('LINKEDIN_AUTHOR_URN');
    const apiVersion =
      this.configService.get<string>('LINKEDIN_API_VERSION') || '202501';

    if (!accessToken || !authorUrn) {
      return {
        platform: 'linkedin',
        action: 'feed_post',
        success: false,
        error:
          'LinkedIn credentials missing (LINKEDIN_ACCESS_TOKEN and LINKEDIN_AUTHOR_URN are required)',
      };
    }

    try {
      const headers = {
        Authorization: `Bearer ${accessToken}`,
        'LinkedIn-Version': apiVersion,
        'X-Restli-Protocol-Version': '2.0.0',
      };

      // Step 1: Download the image from the provided URL
      const imageResponse = await firstValueFrom(
        this.httpService.get<ArrayBuffer>(input.imageUrl, {
          responseType: 'arraybuffer',
        }),
      );
      const imageBuffer = Buffer.from(imageResponse.data);
      const contentType =
        (imageResponse.headers['content-type'] as string) || 'image/jpeg';

      // Step 2: Initialize image upload in LinkedIn Images API
      const initResponse = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/rest/images?action=initializeUpload`,
          {
            initializeUploadRequest: {
              owner: authorUrn,
            },
          },
          { headers },
        ),
      );

      const uploadUrl: string = initResponse.data?.value?.uploadUrl;
      const imageUrn: string = initResponse.data?.value?.image;

      if (!uploadUrl || !imageUrn) {
        throw new Error(
          'LinkedIn initializeUpload did not return uploadUrl and image URN',
        );
      }

      // Step 3: Upload raw image bytes to LinkedIn uploadUrl
      await firstValueFrom(
        this.httpService.put(uploadUrl, imageBuffer, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': contentType,
          },
        }),
      );

      // Step 4: Create the LinkedIn Post with commentary and uploaded image URN
      const postResponse = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/rest/posts`,
          {
            author: authorUrn,
            commentary: input.text,
            visibility: 'PUBLIC',
            distribution: {
              feedDistribution: 'MAIN_FEED',
              targetEntities: [],
              thirdPartyDistributionChannels: [],
            },
            content: {
              media: {
                id: imageUrn,
              },
            },
            lifecycleState: 'PUBLISHED',
            isReshareDisabledByAuthor: false,
          },
          { headers },
        ),
      );

      const postId =
        (postResponse.headers['x-restli-id'] as string) ||
        postResponse.data?.id ||
        imageUrn;

      return {
        platform: 'linkedin',
        action: 'feed_post',
        success: true,
        postId,
        details: { imageUrn },
      };
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error_description ||
        err?.message ||
        'Unknown LinkedIn API error';
      this.logger.error(`LinkedIn publishPost failed: ${message}`);
      return {
        platform: 'linkedin',
        action: 'feed_post',
        success: false,
        error: message,
      };
    }
  }
}
