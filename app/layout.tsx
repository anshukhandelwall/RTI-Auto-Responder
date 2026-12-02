import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GovRTI AI Auto-Responder | Smart RTI Management Portal",
  description:
    "AI-Powered Right to Information (RTI) Auto-Responder for Government Departments — Automated routing, semantic search, and officer-approved responses.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
