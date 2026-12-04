import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Menu } from "@/components/ui/overlay";
import { cn } from "@/lib/utils";

export { Dialog as GlassModal } from "@/components/ui/overlay";

export function GlassCard({ dark, className, ...p }: HTMLAttributes<HTMLDivElement> & { dark?: boolean }) {
  return <div className={cn(dark ? "glass-dark text-white" : "glass", "rounded-3xl", className)} {...p} />;
}

const tones = {
  light: "glass text-ink hover:bg-white/90",
  dark: "glass-dark text-white hover:bg-ink",
  green: "bg-brand text-white shadow-md shadow-brand/25 hover:bg-brand-dark",
};
const sizes = { sm: "h-9 px-3.5 text-[13px]", md: "h-11 px-5 text-sm", lg: "h-12 px-6 text-[15px]" };

export const GlassButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones; size?: keyof typeof sizes }>(
  ({ tone = "light", size = "md", className, type = "button", ...p }, ref) => (
    <button ref={ref} type={type} className={cn("inline-flex items-center justify-center gap-2 rounded-full font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50", tones[tone], sizes[size], className)} {...p} />
  ),
);
GlassButton.displayName = "GlassButton";

export const GlassInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn("glass h-12 w-full rounded-2xl px-4 text-[15px] text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25", className)} {...p} />
));
GlassInput.displayName = "GlassInput";

export function GlassTextarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("glass w-full rounded-2xl px-4 py-3 text-[15px] text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25", className)} {...p} />;
}

// Dark hero container with a soft, static green glow. No animation, so it stays cheap on low-end phones.
export function GlassHeader({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <header className={cn("glass-dark relative rounded-[2rem] p-5 text-white", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem]">
        <div className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-brand/[0.35] blur-3xl" />
        <div className="absolute -bottom-16 -left-8 h-40 w-40 rounded-full bg-white/10 blur-3xl" />
      </div>
      <div className="relative">{children}</div>
    </header>
  );
}

export function GlassDropdown({ trigger, children, width }: { trigger: Parameters<typeof Menu>[0]["trigger"]; children: Parameters<typeof Menu>[0]["children"]; width?: string }) {
  return <Menu trigger={trigger} width={width}>{children}</Menu>;
}
