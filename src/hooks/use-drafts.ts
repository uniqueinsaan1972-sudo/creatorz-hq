import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { videosService } from "@/services/videos";
import type { NewVideoInput, VideoDraft } from "@/types";

// "Drafts" is the Phase 1 name; these hooks now return every video in the workspace.
export function useDrafts() {
  const { workspace } = useAuth();
  return useQuery({ queryKey: ["videos", workspace?.id], queryFn: () => videosService.list(workspace!.id), enabled: !!workspace });
}

export function useCreateDraft() {
  const qc = useQueryClient();
  const { workspace, user } = useAuth();
  return useMutation({
    mutationFn: (i: NewVideoInput) => videosService.create(workspace!.id, user!.id, i),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["videos"] }),
  });
}

export function useDeleteDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: VideoDraft) => videosService.remove(v),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["videos"] }); qc.invalidateQueries({ queryKey: ["jobs"] }); },
  });
}

export const useSignedUrl = (path: string | null) =>
  useQuery({ queryKey: ["signed", path], queryFn: () => videosService.signedUrl(path!), enabled: !!path, staleTime: 50 * 60_000 });

export const useSignedCover = (path: string | null | undefined) =>
  useQuery({ queryKey: ["cover", path], queryFn: () => videosService.signedCoverUrl(path!), enabled: !!path, staleTime: 50 * 60_000, retry: false });
