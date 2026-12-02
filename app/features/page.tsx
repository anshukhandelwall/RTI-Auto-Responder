import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { CheckCircle2 } from "lucide-react";

const FEATURE_GROUPS = [
  {
    role: "Citizen Portal",
    items: [
      "Secure registration, login & profile management",
      "Submit RTI with supporting PDF, JPG, or PNG uploads (5 MB max)",
      "Automatic AI categorization & unique RTI number generation",
      "Real-time status tracking & full status history timeline",
      "Download official officer-approved RTI responses",
    ],
  },
  {
    role: "Government Officer Portal",
    items: [
      "Department-isolated queue of assigned RTI applications",
      "AI classification insights & recommended department reasoning",
      "Vector semantic search across historical RTIs with similarity scores",
      "One-click AI draft generation with missing-record checklists",
      "Edit, approve, reject, or request additional info from citizens",
    ],
  },
  {
    role: "Super Admin Portal",
    items: [
      "Live analytics dashboard with Recharts visualizations",
      "Manage 10+ government departments & officer accounts",
      "Assign or reassign RTI applications across departments",
      "Monitor AI draft approvals & system-wide audit logs",
      "Configure SLA days, AI confidence thresholds & disclaimers",
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicNavbar />
      <main className="mx-auto max-w-6xl flex-1 px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">Platform Features</h1>
        <p className="mt-3 text-slate-600">
          Purpose-built capabilities for Citizens, Public Information Officers,
          and Super Administrators.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {FEATURE_GROUPS.map((group) => (
            <div
              key={group.role}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <h2 className="text-lg font-bold text-blue-800">{group.role}</h2>
              <ul className="mt-4 space-y-3">
                {group.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
