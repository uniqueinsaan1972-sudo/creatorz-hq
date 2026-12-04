import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { socialService } from "@/services/social";

export function useSocialAccounts() {
  const { workspace } = useAuth();
  return useQuery({ queryKey: ["social", workspace?.id], queryFn: () => socialService.list(workspace!.id), enabled: !!workspace });
}
export function useDisconnect() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => socialService.disconnect(id), onSuccess: () => { qc.invalidateQueries({ queryKey: ["social"] }); qc.invalidateQueries({ queryKey: ["jobs"] }); } });
}
