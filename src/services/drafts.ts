import type { NewDraft, VideoDraft } from "@/types";

// Phase 1 persistence: this device only. Phase 2/3 replace this file with Supabase calls
// (same function names), so no page needs to change.
const KEY = "chq.drafts.v1";

function read(): VideoDraft[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as VideoDraft[]) : [];
  } catch {
    return [];
  }
}

function write(items: VideoDraft[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    throw new Error("Couldn’t save on this device. Your browser storage may be full or blocked.");
  }
}

export const draftsService = {
  async list(): Promise<VideoDraft[]> {
    return read().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async create(input: NewDraft): Promise<VideoDraft> {
    const draft: VideoDraft = { ...input, id: crypto.randomUUID(), status: "draft", createdAt: new Date().toISOString() };
    write([draft, ...read()]);
    return draft;
  },
  async remove(id: string): Promise<void> {
    write(read().filter((d) => d.id !== id));
  },
};
