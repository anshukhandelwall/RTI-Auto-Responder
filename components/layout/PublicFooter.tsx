import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 text-white">
              <ShieldCheck className="h-6 w-6 text-teal-400" />
              <span className="text-lg font-bold">GovRTI AI Auto-Responder</span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-400">
              A digital governance platform streamlining Right to Information (RTI Act,
              2005) processing with Gemini AI classification, semantic precedent
              search, and mandatory officer approval.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/about" className="hover:text-white">
                  About RTI System
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-white">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/features" className="hover:text-white">
                  AI & Security Features
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white">
                  Contact & Support
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">Portals</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/register" className="hover:text-white">
                  Citizen Registration
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Citizen / Officer / Admin Login
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-slate-800 pt-6 text-xs text-slate-500 flex flex-col sm:flex-row justify-between gap-2">
          <p>© {new Date().getFullYear()} GovRTI AI Auto-Responder. Built for transparent governance.</p>
          <p>AI drafts are advisory only; every response requires authorized PIO approval.</p>
        </div>
      </div>
    </footer>
  );
}
