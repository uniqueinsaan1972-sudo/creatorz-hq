import { useQuery } from "@tanstack/react-query";
import { useLocalState } from "@/hooks/use-local-state";
import { aiService } from "@/services/ai";

export interface CreatorProfile { niche: string; audience: string; category: string; language: string; style: string }
export const EMPTY_PROFILE: CreatorProfile = { niche: "", audience: "", category: "", language: "English", style: "Friendly" };
export const LANGUAGES = ["English", "Urdu", "Hindi", "Arabic", "Spanish", "French"];

export const useCreatorProfile = () => useLocalState<CreatorProfile>("chq.ai.profile", EMPTY_PROFILE);

// null = unknown or unreachable (treated as "not configured" in the UI)
export function useAiStatus() {
  return useQuery({ queryKey: ["ai-status"], queryFn: async () => (await aiService.status()).configured, staleTime: 5 * 60_000, retry: false });
}
