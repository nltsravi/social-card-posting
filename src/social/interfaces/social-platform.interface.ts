export type FeedPlatform = 'linkedin' | 'instagram' | 'facebook';
export type StatusPlatform = 'instagram' | 'facebook' | 'whatsapp';
export type WhatsAppMode = 'status' | 'message';

export type SocialActionType =
  | 'feed_post'
  | 'story_status'
  | 'whatsapp_status'
  | 'whatsapp_message';

export interface PlatformResult {
  platform: string;
  action: SocialActionType;
  success: boolean;
  simulated?: boolean;
  postId?: string;
  details?: Record<string, unknown>;
  error?: string;
}

export interface FeedPostInput {
  text: string;
  imageUrl: string;
  dryRun?: boolean;
}

export interface StatusPostInput {
  imageUrl: string;
  text?: string;
  whatsappNumber?: string;
  whatsappMode?: WhatsAppMode;
  dryRun?: boolean;
}
