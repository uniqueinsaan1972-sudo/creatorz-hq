import PageHeader from "@/components/layout/PageHeader";
import IdeasPanel from "@/components/dashboard/IdeasPanel";

export default function Ideas() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Content ideas" description="Fresh video ideas based on your niche, audience and the data we really have. Nothing here claims what will go viral." />
      <IdeasPanel limit={5} />
    </div>
  );
}
