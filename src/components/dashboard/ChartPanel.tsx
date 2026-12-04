import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export interface Point { label: string; value: number }

// Renders only real, synchronized data. With no data it shows an empty state, never sample numbers.
export default function ChartPanel({ title, data, emptyText }: { title: string; data: Point[]; emptyText: string }) {
  return (
    <Card>
      <CardHeader title={title} />
      {data.length === 0 ? (
        <EmptyState icon={BarChart3} title="No data yet" description={emptyText} />
      ) : (
        <div className="h-60 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <CartesianGrid stroke="#E8EAED" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#747B84" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 12, fill: "#747B84" }} tickLine={false} axisLine={false} width={40} />
              <Tooltip />
              <Area type="monotone" dataKey="value" stroke="#16A36A" fill="#16A36A" fillOpacity={0.12} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
