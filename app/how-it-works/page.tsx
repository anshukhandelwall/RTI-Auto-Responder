import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";

const STEPS = [
  {
    num: "1",
    title: "Citizen Registration & Submission",
    desc: "Citizens create an account, enter RTI subject and detailed questions, attach supporting PDF/JPG/PNG documents (up to 5 MB), and receive a unique RTI application number.",
  },
  {
    num: "2",
    title: "AI Classification & Department Recommendation",
    desc: "Google Gemini analyzes the request, extracts keywords, assigns the best category, and recommends the target government department with a confidence score and explanation.",
  },
  {
    num: "3",
    title: "Admin Review & Department Assignment",
    desc: "Super Admins review pending applications, assign them to the appropriate department and officer, and trigger instant notifications.",
  },
  {
    num: "4",
    title: "Semantic Search & AI Draft Generation",
    desc: "The assigned officer runs vector semantic search over past RTIs, generates a structured AI draft with missing-information flags, and edits it as needed.",
  },
  {
    num: "5",
    title: "Officer Approval & Citizen Download",
    desc: "Once the officer approves the final response, it is officially dispatched, the citizen is notified, and the official response letter can be downloaded anytime.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicNavbar />
      <main className="mx-auto max-w-4xl flex-1 px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">How It Works</h1>
        <p className="mt-3 text-slate-600">
          A transparent, 5-stage workflow combining Gemini AI automation with
          human-in-the-loop government verification.
        </p>

        <div className="mt-10 space-y-5">
          {STEPS.map((s) => (
            <div
              key={s.num}
              className="flex gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-700 text-sm font-bold text-white">
                {s.num}
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{s.title}</h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {s.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
