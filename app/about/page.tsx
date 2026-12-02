import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { ShieldCheck, Scale, Sparkles } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicNavbar />
      <main className="mx-auto max-w-4xl flex-1 px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">
          About GovRTI AI Auto-Responder
        </h1>
        <p className="mt-4 text-slate-600 leading-relaxed">
          The Right to Information (RTI) Act, 2005 empowers every citizen to seek
          timely, transparent information from public authorities. However,
          Public Information Officers (PIOs) often face high volumes of
          applications, manual department routing delays, and repetitive drafting
          workloads.
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Scale className="h-6 w-6 text-blue-700" />
            <h2 className="mt-3 font-semibold text-slate-900">
              RTI Act Compliance
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Tracks 30-day statutory SLA timelines, maintains complete status
              histories, and preserves official response records.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Sparkles className="h-6 w-6 text-teal-600" />
            <h2 className="mt-3 font-semibold text-slate-900">
              Responsible AI
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Google Gemini assists with routing and drafting, but never fabricates
              facts or sends responses without explicit officer approval.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <ShieldCheck className="h-6 w-6 text-blue-700" />
            <h2 className="mt-3 font-semibold text-slate-900">
              Citizen Privacy
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Strict role-based isolation ensures citizens only see their own
              applications and officers only access their assigned department.
            </p>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
