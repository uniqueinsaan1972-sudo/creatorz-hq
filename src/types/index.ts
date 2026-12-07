export const PLATFORM_KEYS = ["youtube", "instagram", "tiktok", "facebook"] as const;
export type PlatformKey = (typeof PLATFORM_KEYS)[number];

// Platforms the backend can actually publish to today. Keep in sync with supabase/functions/_shared/providers.ts.
export const PUBLISHABLE: PlatformKey[] = ["youtube", "instagram", "facebook"];

export type MetaFieldName = "title" | "description" | "tags" | "caption" | "hashtags";
export interface MetaField { name: MetaFieldName; label: string; multiline?: boolean; hint?: string }

export interface PlatformConfig {
  label: string;
  fields: MetaField[];
  coverLabel: string;
  access: string; // what the official API needs, shown honestly in the UI
}

export const PLATFORMS: Record<PlatformKey, PlatformConfig> = {
  youtube: {
    label: "YouTube",
    coverLabel: "Thumbnail",
    access: "Google OAuth with the YouTube Data API. Uploads from unverified API projects are limited to private videos until Google audits the project.",
    fields: [
      { name: "title", label: "Title", hint: "Up to 100 characters." },
      { name: "description", label: "Description", multiline: true },
      { name: "tags", label: "Tags", hint: "Separate with commas." },
    ],
  },
  instagram: {
    label: "Instagram",
    coverLabel: "Cover image",
    access: "Meta login. Needs an Instagram Professional account linked to your Facebook Page. Posts are Reels.",
    fields: [
      { name: "caption", label: "Caption", multiline: true, hint: "Up to 2,200 characters." },
      { name: "hashtags", label: "Hashtags" },
    ],
  },
  tiktok: {
    label: "TikTok",
    coverLabel: "Cover image",
    access: "TikTok Content Posting API approval is required to publish.",
    fields: [
      { name: "caption", label: "Caption", multiline: true },
      { name: "hashtags", label: "Hashtags" },
    ],
  },
  facebook: {
    label: "Facebook",
    coverLabel: "Cover image",
    access: "Meta login. Needs a Facebook Page. Connecting Facebook also connects its linked Instagram.",
    fields: [{ name: "caption", label: "Post text", multiline: true }],
  },
};

export type VideoStatus = "draft" | "processing" | "scheduled" | "published" | "failed";
export const STATUS_LABEL: Record<VideoStatus, string> = {
  draft: "Draft", processing: "Processing", scheduled: "Scheduled", published: "Published", failed: "Failed",
};

export interface PlatformMeta { title?: string; description?: string; tags?: string; caption?: string; hashtags?: string }

export interface VideoDraft {
  id: string;
  title: string;
  description: string;
  hashtags: string;
  keywords: string;
  platforms: PlatformKey[];
  meta: Record<PlatformKey, PlatformMeta>;
  fileName: string | null;
  fileSize: number | null;
  thumbnailName: string | null;
  filePath: string | null;
  coverPath: string | null;
  status: VideoStatus;
  views?: number;
  createdAt: string;
}
export interface NewVideoInput {
  title: string; description: string; hashtags: string; keywords: string;
  platforms: PlatformKey[]; meta: Record<PlatformKey, PlatformMeta>;
  file: File | null; cover: File | null;
  onProgress?: (fraction: number) => void;
}

export type JobStatus = "queued" | "processing" | "published" | "failed" | "cancelled";
export interface PublishJob {
  id: string; video_id: string; platform: PlatformKey; scheduled_for: string; status: JobStatus;
  attempts: number; last_error: string | null; external_url: string | null; finished_at: string | null;
  videos: { title: string } | null;
}
export interface SocialAccount {
  id: string; platform: PlatformKey; display_name: string; avatar_url: string | null; last_synced_at: string | null; via: "direct" | "publer";
}
