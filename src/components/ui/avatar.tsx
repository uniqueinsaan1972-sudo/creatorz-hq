import { cn } from "@/lib/utils";

export function Avatar({ url, name, className }: { url?: string | null; name: string; className?: string }) {
  return url
    ? <img src={url} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />
    : <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full bg-brand font-semibold text-white", className)}>{(name[0] ?? "?").toUpperCase()}</span>;
}
