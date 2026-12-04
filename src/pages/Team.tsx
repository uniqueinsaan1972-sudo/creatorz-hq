import { Check, Minus } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/feedback";

const ROLES = ["Owner", "Admin", "Editor", "Social Media Manager", "Viewer"] as const;
const PERMS: { label: string; roles: (typeof ROLES)[number][] }[] = [
  { label: "Upload and edit content", roles: ["Owner", "Admin", "Editor", "Social Media Manager"] },
  { label: "Approve content", roles: ["Owner", "Admin"] },
  { label: "Publish and schedule", roles: ["Owner", "Admin", "Social Media Manager"] },
  { label: "View analytics", roles: ["Owner", "Admin", "Editor", "Social Media Manager", "Viewer"] },
  { label: "Manage team and permissions", roles: ["Owner", "Admin"] },
  { label: "Connect platforms", roles: ["Owner", "Admin"] },
  { label: "Delete the workspace", roles: ["Owner"] },
];

export default function Team() {
  return (
    <>
      <PageHeader title="Team Management" description="Invite collaborators without ever sharing social media passwords." />
      <div className="mb-4"><Notice>Invitations and enforced permissions arrive in Phase 8, backed by server-side checks. The table below is the planned role design, not active access control.</Notice></div>
      <Card>
        <CardHeader title="Members" />
        <div className="flex items-center justify-between px-4 py-3">
          <div><p className="text-[13.5px] font-medium">You</p><p className="text-xs text-muted">Preview account</p></div>
          <Badge tone="green">Owner</Badge>
        </div>
      </Card>
      <Card className="mt-4 overflow-x-auto">
        <CardHeader title="Planned roles and permissions" />
        <table className="w-full min-w-[640px] text-[13px]">
          <thead><tr className="border-b border-line text-left text-muted"><th className="px-4 py-2 font-medium">Permission</th>{ROLES.map((r) => <th key={r} className="px-2 py-2 text-center font-medium">{r}</th>)}</tr></thead>
          <tbody>
            {PERMS.map((p) => (
              <tr key={p.label} className="border-b border-line last:border-0">
                <td className="px-4 py-2.5">{p.label}</td>
                {ROLES.map((r) => <td key={r} className="px-2 py-2.5 text-center">{p.roles.includes(r) ? <Check aria-label="Allowed" className="mx-auto h-4 w-4 text-brand" /> : <Minus aria-label="Not allowed" className="mx-auto h-4 w-4 text-line" />}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
