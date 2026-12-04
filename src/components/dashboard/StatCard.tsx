import type { LucideIcon } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";

export default function StatCard({ label, value, note, icon: Icon }: { label: string; value: string; note: string; icon: LucideIcon }) {
  return (
    <Card>
      <CardBody>
        <div className="flex items-center justify-between text-muted">
          <span className="text-[13px]">{label}</span>
          <Icon className="h-4 w-4" />
        </div>
        <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
        <p className="mt-1 text-xs text-muted">{note}</p>
      </CardBody>
    </Card>
  );
}
