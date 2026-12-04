import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export type RangePreset = "7d" | "30d" | "90d" | "custom";
export interface RangeValue { preset: RangePreset; from: string; to: string }
export const defaultRange: RangeValue = { preset: "30d", from: "", to: "" };

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: "7d", label: "Last 7 days" }, { value: "30d", label: "Last 30 days" }, { value: "90d", label: "Last 90 days" }, { value: "custom", label: "Custom" },
];

export default function DateRangeFilter({ value, onChange }: { value: RangeValue; onChange: (v: RangeValue) => void }) {
  const invalid = value.preset === "custom" && value.from !== "" && value.to !== "" && value.from > value.to;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-md border border-line bg-white p-0.5">
        {PRESETS.map((p) => (
          <button key={p.value} type="button" aria-pressed={value.preset === p.value} onClick={() => onChange({ ...value, preset: p.value })}
            className={cn("rounded px-2.5 py-1 text-[13px] font-medium transition-colors", value.preset === p.value ? "bg-ink text-white" : "text-muted hover:text-ink")}>
            {p.label}
          </button>
        ))}
      </div>
      {value.preset === "custom" && (
        <div className="flex items-center gap-2">
          <Input type="date" aria-label="From date" value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })} className="w-36" />
          <span className="text-muted">to</span>
          <Input type="date" aria-label="To date" value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} className="w-36" />
          {invalid && <span role="alert" className="text-xs text-red-600">The start date must be before the end date.</span>}
        </div>
      )}
    </div>
  );
}
