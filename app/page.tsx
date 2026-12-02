import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  FileSearch,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Button } from "@/components/ui/button";

const DEPARTMENTS_PREVIEW = [
  "Public Works Department",
  "Education Department",
  "Health Department",
  "Revenue Department",
  "Police Department",
  "Transport Department",
  "Electricity Department",
  "Municipal Corporation",
  "Rural Development Department",
  "Food & Civil Supplies",
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-blue-950 via-blue-900 to-teal-900 text-white">
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3.5 py-1 text-xs font-semibold text-teal-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Powered by Google Gemini AI & MongoDB Atlas
                </div>
                <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl leading-tight">
                  AI-Powered RTI Auto-Responder for Government Departments
                </h1>
                <p className="mt-5 text-lg text-blue-100 leading-relaxed">
                  Accelerate Right to Information (RTI Act, 2005) responses from
                  weeks to hours. Automated AI categorization, department routing,
                  semantic precedent search, and officer-verified draft generation.
                </p>
                <div className="mt-8 flex flex-wrap gap-4">
                  <Link href="/register">
                    <Button size="lg" variant="teal">
                      File an RTI Application
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button
                      size="lg"
                      variant="outline"
                      className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                    >
                      Officer & Admin Portal
                    </Button>
                  </Link>
                </div>
                <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-blue-200">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-teal-400" />
                    100% Human-in-the-Loop Approval
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-teal-400" />
                    Department-Scoped RBAC
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-teal-400" />
                    Complete Audit Trail
                  </span>
                </div>
              </div>

              {/* Workflow Preview Card */}
              <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md shadow-2xl">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-teal-300">
                  End-to-End RTI Governance Pipeline
                </h3>
                <div className="mt-5 space-y-4">
                  {[
                    {
                      step: "01",
                      title: "Citizen Submits RTI & Supporting Docs",
                      desc: "Unique tracking ID generated; files validated via magic-byte signatures.",
                    },
                    {
                      step: "02",
                      title: "Gemini AI Classification & Routing",
                      desc: "Extracts keywords, assigns category, and recommends department with confidence score.",
                    },
                    {
                      step: "03",
                      title: "Semantic Search Across Historical RTIs",
                      desc: "Finds relevant past responses using Gemini embeddings & vector similarity.",
                    },
                    {
                      step: "04",
                      title: "PIO Reviews, Edits & Approves Draft",
                      desc: "AI never sends unapproved replies—authorized officers verify every response.",
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="flex gap-4 rounded-xl border border-white/10 bg-slate-950/40 p-3.5"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-xs font-bold text-teal-300">
                        {item.step}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-white">{item.title}</p>
                        <p className="mt-0.5 text-xs text-blue-100/80">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold text-slate-900">
              Built for Transparency, Speed, and Accountability
            </h2>
            <p className="mt-3 text-slate-600">
              Three dedicated portals working in unison to uphold the Right to
              Information Act, 2005.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: <Bot className="h-6 w-6 text-blue-700" />,
                title: "Gemini AI Classification",
                desc: "Automatically analyzes RTI subjects and descriptions to extract keywords and recommend the exact government department.",
              },
              {
                icon: <FileSearch className="h-6 w-6 text-teal-600" />,
                title: "Vector Semantic Search",
                desc: "Retrieves precedent RTI responses using Gemini embeddings and MongoDB vector similarity so officers never start from scratch.",
              },
              {
                icon: <UserCheck className="h-6 w-6 text-blue-700" />,
                title: "Mandatory Officer Approval",
                desc: "AI drafts explicitly highlight missing departmental records and require Public Information Officer sign-off before release.",
              },
              {
                icon: <Lock className="h-6 w-6 text-teal-600" />,
                title: "Enterprise-Grade Security",
                desc: "HTTP-only JWT sessions, bcrypt hashing, strict department isolation, prompt-injection guards, and private file storage.",
              },
              {
                icon: <Building2 className="h-6 w-6 text-blue-700" />,
                title: "10+ Government Departments",
                desc: "Pre-configured for PWD, Education, Health, Revenue, Police, Transport, Electricity, Municipal, Rural, and Civil Supplies.",
              },
              {
                icon: <ShieldCheck className="h-6 w-6 text-teal-600" />,
                title: "Immutable Audit Logs",
                desc: "Every login, AI classification, draft edit, approval, and status transition is logged for complete administrative oversight.",
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100">
                  {feat.icon}
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Supported Departments */}
        <section className="border-t border-slate-200 bg-white py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-xl font-bold text-slate-900">
              Integrated Government Departments
            </h2>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {DEPARTMENTS_PREVIEW.map((dept) => (
                <div
                  key={dept}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-center text-xs font-medium text-slate-700"
                >
                  {dept}
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
