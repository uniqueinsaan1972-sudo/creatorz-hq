import { Image as ImageIcon } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

const SIZES = [
  { p: "YouTube thumbnail", s: "1280 × 720 px", r: "16:9" },
  { p: "Instagram Reels cover", s: "1080 × 1920 px", r: "9:16" },
  { p: "TikTok cover", s: "1080 × 1920 px", r: "9:16" },
  { p: "Facebook video thumbnail", s: "1280 × 720 px", r: "16:9" },
];

export default function ThumbnailStudio() {
  return (
    <>
      <PageHeader title="Thumbnail Studio" description="Design thumbnails and covers for every platform." />
      <Card><EmptyState icon={ImageIcon} title="The editor arrives in Phase 9" description="You’ll be able to add a background, text, shapes and images, then export at the right size for each platform." /></Card>
      <Card className="mt-4">
        <CardHeader title="Planned export sizes" />
        <ul className="divide-y divide-line">
          {SIZES.map((s) => <li key={s.p} className="flex items-center justify-between px-4 py-2.5 text-[13.5px]"><span>{s.p}</span><span className="text-muted">{s.s} · {s.r}</span></li>)}
        </ul>
      </Card>
    </>
  );
}
