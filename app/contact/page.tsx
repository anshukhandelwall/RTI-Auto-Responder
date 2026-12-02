import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Mail, MapPin, Phone } from "lucide-react";

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicNavbar />
      <main className="mx-auto max-w-4xl flex-1 px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">Contact & Helpdesk</h1>
        <p className="mt-3 text-slate-600">
          Need assistance with filing an RTI application or departmental onboarding?
          Reach out to the Central RTI Helpdesk.
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <Mail className="h-5 w-5 text-blue-700" />
            <h2 className="mt-3 font-semibold text-slate-900">Email Support</h2>
            <p className="mt-1 text-sm text-slate-600">helpdesk@govrti.gov.in</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <Phone className="h-5 w-5 text-teal-600" />
            <h2 className="mt-3 font-semibold text-slate-900">Toll-Free Helpline</h2>
            <p className="mt-1 text-sm text-slate-600">1800-11-0205 (Mon–Fri)</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <MapPin className="h-5 w-5 text-blue-700" />
            <h2 className="mt-3 font-semibold text-slate-900">Secretariat</h2>
            <p className="mt-1 text-sm text-slate-600">
              Central RTI Cell, CGO Complex, New Delhi
            </p>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
