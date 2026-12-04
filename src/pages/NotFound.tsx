import { Link } from "react-router-dom";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-sm text-muted">404</p>
      <h1 className="mt-1 text-xl font-semibold">Page not found</h1>
      <p className="mt-1 text-[13px] text-muted">That page doesn’t exist or was moved.</p>
      <Link to="/" className={buttonClass("primary", "md", "mt-4")}>Back to Overview</Link>
    </div>
  );
}
