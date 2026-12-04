import { Inbox } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/form";
import { PLATFORMS, PLATFORM_KEYS } from "@/types";

export default function Comments() {
  return (
    <>
      <PageHeader title="Comments" description="One inbox for comments from every connected platform." />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input disabled aria-label="Search comments" placeholder="Search comments" className="w-full sm:w-64" />
        <Select disabled aria-label="Platform" className="w-auto"><option>All platforms</option>{PLATFORM_KEYS.map((k) => <option key={k}>{PLATFORMS[k].label}</option>)}</Select>
        <Select disabled aria-label="Sort" className="w-auto"><option>Newest first</option></Select>
      </div>
      <Card><EmptyState icon={Inbox} title="No comments yet" description="Comments appear here after you connect a platform and sync (Phase 8). Replies depend on each platform’s API permissions. Filters turn on once there are comments." /></Card>
    </>
  );
}
