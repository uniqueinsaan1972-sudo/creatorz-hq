import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { analyticsService } from "@/services/analytics";

export function useSnapshots(from: string, to?: string) {
  const { workspace } = useAuth();
  return useQuery({ queryKey: ["snapshots", workspace?.id, from, to], queryFn: () => analyticsService.snapshots(workspace!.id, from, to), enabled: !!workspace });
}
export function useVideoStats() {
  const { workspace } = useAuth();
  return useQuery({ queryKey: ["vstats", workspace?.id], queryFn: () => analyticsService.videoStats(workspace!.id), enabled: !!workspace });
}
export function useSyncAnalytics() {
  const qc = useQueryClient();
  const { workspace } = useAuth();
  return useMutation({
    mutationFn: () => analyticsService.sync(workspace!.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["snapshots"] }); qc.invalidateQueries({ queryKey: ["vstats"] }); qc.invalidateQueries({ queryKey: ["social"] }); },
  });
}
