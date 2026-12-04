import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { publishingService } from "@/services/publishing";

export function useJobs() {
  const { workspace } = useAuth();
  return useQuery({
    queryKey: ["jobs", workspace?.id],
    queryFn: () => publishingService.list(workspace!.id),
    enabled: !!workspace,
    // Poll while something is waiting or running so status changes appear without a reload.
    refetchInterval: (q) => (q.state.data?.some((j) => j.status === "queued" || j.status === "processing") ? 15_000 : false),
  });
}
export function useReschedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { jobId: string; scheduledFor: string }) => publishingService.reschedule(a.jobId, a.scheduledFor),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["jobs"] }),
  });
}
export function useJobAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { action: "retry" | "cancel"; jobId: string }) => publishingService.act(a.action, a.jobId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["jobs"] }); qc.invalidateQueries({ queryKey: ["videos"] }); },
  });
}
