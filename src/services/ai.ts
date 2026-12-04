import { callFunction } from "@/lib/supabase";

export interface Brief { about: string; niche: string; audience: string; language: string; keywords: string }
export interface TitleOption { title: string; why: string }
export interface PlatformCopy {
  youtube: { description: string; tags: string[] };
  instagram: { caption: string; hashtags: string[] };
  tiktok: { caption: string; hashtags: string[] };
  facebook: { caption: string };
}
export interface HashtagSet { broad: string[]; niche: string[]; topic: string[]; keywords: string[] }
export interface Idea { title: string; why: string; format: string }

// Every call goes through the ai-generate Edge Function. The AI key never reaches the browser.
export const aiService = {
  status: () => callFunction<{ configured: boolean }>("ai-generate", { action: "status" }),
  titles: (workspaceId: string, b: Brief) => callFunction<{ options: TitleOption[] }>("ai-generate", { action: "titles", workspaceId, ...b }),
  descriptions: (workspaceId: string, b: Brief, title: string) => callFunction<PlatformCopy>("ai-generate", { action: "descriptions", workspaceId, title, ...b }),
  hashtags: (workspaceId: string, b: Brief, title: string) => callFunction<HashtagSet>("ai-generate", { action: "hashtags", workspaceId, title, ...b }),
  ideas: (workspaceId: string, a: { niche: string; audience: string; language: string; recent: string[]; top: { title: string; views: number }[] }) =>
    callFunction<{ ideas: Idea[] }>("ai-generate", { action: "ideas", workspaceId, ...a }),
};
