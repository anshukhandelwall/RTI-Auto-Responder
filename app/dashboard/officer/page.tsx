"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  FileText,
  Sparkles,
  Search,
  CheckCircle2,
  XCircle,
  Download,
  AlertTriangle,
  Send,
  Save,
  ClipboardCheck,
} from "lucide-react";
import { DashboardShell, NavItem } from "@/components/layout/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ALLOWED_STATUS_TRANSITIONS,
  RTI_STATUSES,
  RtiStatus,
} from "@/types/rti";
import { formatDate, formatDateTime } from "@/lib/utils";

interface OfficerProfile {
  id: string;
  name: string;
  email: string;
  department?: { name: string; code: string } | null;
}

interface RtiApp {
  id: string;
  applicationNumber: string;
  subject: string;
  description: string;
  category: string;
  status: string;
  submittedAt: string;
  applicantName: string;
  applicantEmail: string;
  applicantMobile: string;
  applicantAddress: string;
  aiClassification?: {
    category: string;
    keywords: string[];
    recommendedDepartmentName: string;
    confidenceScore: number;
    reasoning: string;
  } | null;
  documents: { id: string; originalName: string }[];
  statusHistory: {
    status: string;
    changedByRole: string;
    remarks?: string;
    timestamp: string;
  }[];
}

interface AiDraft {
  id: string;
  generatedContent: string;
  editedContent?: string;
  missingInformation: string[];
  approvalStatus: "pending" | "approved" | "rejected";
  modelUsed: string;
  createdAt: string;
}

interface SemanticMatch {
  applicationId: string;
  applicationNumber: string;
  subject: string;
  similarityScore: number;
  snippet: string;
  searchMode: string;
}

export default function OfficerDashboardPage() {
  const [activeTab, setActiveTab] = useState("queue");
  const [profile, setProfile] = useState<OfficerProfile | null>(null);
  const [applications, setApplications] = useState<RtiApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Workbench Modal
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState<RtiApp | null>(null);
  const [drafts, setDrafts] = useState<AiDraft[]>([]);
  const [draftText, setDraftText] = useState("");
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [semanticMatches, setSemanticMatches] = useState<SemanticMatch[]>([]);
  const [searchMode, setSearchMode] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState("");
  const [actionError, setActionError] = useState("");
  const [additionalInfoText, setAdditionalInfoText] = useState("");
  const [nextStatus, setNextStatus] = useState("Under Review");

  const loadProfile = useCallback(async () => {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { user: OfficerProfile };
    setProfile(data.user);
  }, []);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        status: statusFilter,
      });
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      const res = await fetch(`/api/rti?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        applications: RtiApp[];
        pagination: { totalPages: number };
      };
      setApplications(data.applications || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, searchQuery]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadProfile();
    }, 0);
    return () => clearTimeout(t);
  }, [loadProfile]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadApplications();
    }, 0);
    return () => clearTimeout(t);
  }, [loadApplications]);

  async function openWorkbench(appId: string) {
    setActionMsg("");
    setActionError("");
    setSemanticMatches([]);
    setSearchMode(null);

    const res = await fetch(`/api/rti/${appId}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      application: RtiApp;
      drafts: AiDraft[];
    };
    setSelectedApp(data.application);
    setDrafts(data.drafts || []);
    const latestDraft = data.drafts?.[0];
    setActiveDraftId(latestDraft?.id || null);
    setDraftText(
      latestDraft?.editedContent || latestDraft?.generatedContent || ""
    );
    setNextStatus(data.application.status);
    setWorkbenchOpen(true);
  }

  async function runSemanticSearch() {
    if (!selectedApp) return;
    setAiBusy(true);
    setActionError("");
    try {
      const res = await fetch(`/api/rti/${selectedApp.id}/semantic-search`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        error?: string;
        searchMode?: string;
        matches?: SemanticMatch[];
      };
      if (!res.ok) {
        setActionError(data.error || "Semantic search failed.");
        return;
      }
      setSemanticMatches(data.matches || []);
      setSearchMode(data.searchMode || null);
    } finally {
      setAiBusy(false);
    }
  }

  async function generateAiDraft() {
    if (!selectedApp) return;
    setAiBusy(true);
    setActionError("");
    setActionMsg("");
    try {
      const res = await fetch(`/api/rti/${selectedApp.id}/draft`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        error?: string;
        draft?: AiDraft;
        searchMode?: string;
      };
      if (!res.ok) {
        setActionError(data.error || "Failed to generate AI draft.");
        return;
      }
      if (data.draft) {
        setDrafts((prev) => [data.draft!, ...prev]);
        setActiveDraftId(data.draft.id);
        setDraftText(data.draft.generatedContent);
        setSearchMode(data.searchMode || null);
        setActionMsg("AI draft generated. Review and verify before approving.");
        await loadApplications();
      }
    } finally {
      setAiBusy(false);
    }
  }

  async function handleDraftAction(action: "edit" | "approve" | "reject") {
    if (!selectedApp || !activeDraftId) return;
    setAiBusy(true);
    setActionError("");
    setActionMsg("");
    try {
      const res = await fetch(`/api/rti/${selectedApp.id}/draft`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draftId: activeDraftId,
          action,
          editedContent: draftText,
          rejectionReason:
            action === "reject" ? "Rejected during officer review" : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionError(data.error || "Failed to process draft action.");
        return;
      }
      setActionMsg(
        action === "approve"
          ? "Official response approved and sent to citizen!"
          : action === "edit"
          ? "Draft edits saved."
          : "Draft rejected."
      );
      await openWorkbench(selectedApp.id);
      await loadApplications();
    } finally {
      setAiBusy(false);
    }
  }

  async function handleStatusUpdate() {
    if (!selectedApp) return;
    setActionError("");
    setActionMsg("");
    const res = await fetch(`/api/rti/${selectedApp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        additionalInfoRequest:
          nextStatus === "Additional Information Required"
            ? additionalInfoText
            : undefined,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setActionError(data.error || "Status update failed.");
      return;
    }
    setActionMsg(`Application status updated to ${nextStatus}.`);
    await openWorkbench(selectedApp.id);
    await loadApplications();
  }

  const navItems: NavItem[] = [
    {
      id: "queue",
      label: "Department Queue",
      icon: <FileText className="h-4 w-4" />,
    },
    {
      id: "responded",
      label: "Response History",
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
  ];

  const displayedApps =
    activeTab === "responded"
      ? applications.filter((a) => a.status === "Responded" || a.status === "Closed")
      : applications;

  const latestDraft = drafts[0];

  return (
    <DashboardShell
      title="Government Officer Workbench"
      roleLabel="Public Information Officer"
      userName={profile?.name || "Officer"}
      userEmail={profile?.email || ""}
      departmentName={profile?.department?.name}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={(q) => {
        setSearchQuery(q);
        setPage(1);
      }}
    >
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>
            {activeTab === "responded"
              ? "Approved & Sent RTI Responses"
              : "Department RTI Applications"}
          </CardTitle>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-52 h-9 text-xs"
          >
            <option value="ALL">All Statuses</option>
            {RTI_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : displayedApps.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No RTI applications assigned to your department match this filter.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-3 pr-4">RTI Number</th>
                      <th className="py-3 pr-4">Applicant</th>
                      <th className="py-3 pr-4">Subject</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4">Submitted</th>
                      <th className="py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedApps.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-blue-700">
                          {app.applicationNumber}
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-slate-700">
                          {app.applicantName}
                        </td>
                        <td className="py-3.5 pr-4 max-w-xs truncate font-medium text-slate-900">
                          {app.subject}
                        </td>
                        <td className="py-3.5 pr-4">
                          <StatusBadge status={app.status} />
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-slate-500">
                          {formatDate(app.submittedAt)}
                        </td>
                        <td className="py-3.5 text-right">
                          <Button
                            size="sm"
                            onClick={() => openWorkbench(app.id)}
                          >
                            Review & Draft
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Officer AI Workbench Modal */}
      <Modal
        open={workbenchOpen}
        onClose={() => setWorkbenchOpen(false)}
        title={
          selectedApp
            ? `Officer Review: ${selectedApp.applicationNumber}`
            : "Officer Review"
        }
        maxWidth="max-w-5xl"
      >
        {selectedApp && (
          <div className="space-y-6 text-xs">
            {actionError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                {actionError}
              </div>
            )}
            {actionMsg && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">
                {actionMsg}
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Left Column: Citizen Request & AI Classification */}
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <StatusBadge status={selectedApp.status} />
                    <span className="text-slate-500">
                      {formatDateTime(selectedApp.submittedAt)}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">
                    {selectedApp.subject}
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-slate-700 leading-relaxed">
                    {selectedApp.description}
                  </p>
                  <div className="mt-3 border-t border-slate-200 pt-3 text-slate-600">
                    <p>
                      <strong>Applicant:</strong> {selectedApp.applicantName} (
                      {selectedApp.applicantMobile})
                    </p>
                    <p>
                      <strong>Address:</strong> {selectedApp.applicantAddress}
                    </p>
                  </div>

                  {selectedApp.documents?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedApp.documents.map((doc) => (
                        <a
                          key={doc.id}
                          href={`/api/files/${selectedApp.id}/${doc.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-blue-700 hover:bg-slate-100"
                        >
                          <Download className="h-3 w-3" />
                          {doc.originalName}
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {selectedApp.aiClassification && (
                  <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
                    <p className="font-semibold text-teal-900">
                      AI Classification & Department Recommendation
                    </p>
                    <p className="mt-1 text-teal-800">
                      Recommended:{" "}
                      <strong>
                        {selectedApp.aiClassification.recommendedDepartmentName}
                      </strong>{" "}
                      ({(selectedApp.aiClassification.confidenceScore * 100).toFixed(0)}
                      %)
                    </p>
                    <p className="mt-1 text-teal-700">
                      {selectedApp.aiClassification.reasoning}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {selectedApp.aiClassification.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-teal-800 border border-teal-200"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Semantic Search */}
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-900">
                      Historical RTI Semantic Search
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={runSemanticSearch}
                      disabled={aiBusy}
                    >
                      <Search className="h-3.5 w-3.5" />
                      Find Similar RTIs
                    </Button>
                  </div>
                  {searchMode && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      Engine:{" "}
                      <span className="font-mono font-semibold">
                        {searchMode}
                      </span>
                    </p>
                  )}
                  <div className="mt-3 space-y-2">
                    {semanticMatches.length === 0 ? (
                      <p className="text-slate-400">
                        Click &quot;Find Similar RTIs&quot; to search historical
                        precedents.
                      </p>
                    ) : (
                      semanticMatches.map((m) => (
                        <div
                          key={m.applicationId}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                        >
                          <div className="flex justify-between font-semibold text-slate-800">
                            <span>{m.applicationNumber}</span>
                            <span className="text-teal-700">
                              {(m.similarityScore * 100).toFixed(1)}% match
                            </span>
                          </div>
                          <p className="mt-0.5 font-medium text-slate-700">
                            {m.subject}
                          </p>
                          <p className="mt-1 text-slate-500 line-clamp-2">
                            {m.snippet}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: AI Draft Generator & Officer Approval */}
              <div className="space-y-4">
                <div className="rounded-xl border border-blue-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">
                      AI Draft Response & Approval
                    </p>
                    <Button
                      size="sm"
                      variant="teal"
                      onClick={generateAiDraft}
                      disabled={aiBusy}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {aiBusy ? "Working..." : "Generate AI Draft"}
                    </Button>
                  </div>

                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      AI drafts are advisory only. Verify all facts, file numbers,
                      and dates before clicking &quot;Approve &amp; Send&quot;.
                    </span>
                  </div>

                  {latestDraft?.missingInformation &&
                    latestDraft.missingInformation.length > 0 && (
                      <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 p-3">
                        <p className="font-semibold text-orange-900">
                          Missing Information to Verify:
                        </p>
                        <ul className="mt-1 list-disc pl-4 text-orange-800 space-y-0.5">
                          {latestDraft.missingInformation.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  <Textarea
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder="Generate an AI draft or write your official RTI response here..."
                    className="mt-3 min-h-[240px] font-mono text-xs"
                  />

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!activeDraftId || aiBusy}
                      onClick={() => handleDraftAction("edit")}
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Edits
                    </Button>
                    <Button
                      size="sm"
                      disabled={!activeDraftId || aiBusy}
                      onClick={() => handleDraftAction("approve")}
                    >
                      <Send className="h-3.5 w-3.5" />
                      Approve & Send to Citizen
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={!activeDraftId || aiBusy}
                      onClick={() => handleDraftAction("reject")}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject Draft
                    </Button>
                  </div>
                </div>

                {/* Status & Additional Info Controls */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <p className="font-semibold text-slate-900">
                    Update Application Status / Request Info
                  </p>
                  {(() => {
                    const current = selectedApp.status as RtiStatus;
                    const allowed = ALLOWED_STATUS_TRANSITIONS[current] || [];
                    const options = [current, ...allowed];
                    return (
                      <>
                        <div className="flex gap-2">
                          <Select
                            value={nextStatus}
                            onChange={(e) => setNextStatus(e.target.value)}
                            className="h-9 text-xs"
                            disabled={allowed.length === 0}
                          >
                            {options.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </Select>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleStatusUpdate}
                            disabled={allowed.length === 0 || nextStatus === current}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Update
                          </Button>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {allowed.length === 0
                            ? "This application is in a terminal state and cannot be transitioned further."
                            : `Valid next transitions from "${current}": ${allowed.join(", ")}.`}
                        </p>
                      </>
                    );
                  })()}
                  {nextStatus === "Additional Information Required" && (
                    <Textarea
                      value={additionalInfoText}
                      onChange={(e) => setAdditionalInfoText(e.target.value)}
                      placeholder="Specify the additional information or clarification needed from the citizen..."
                      className="min-h-[70px] text-xs"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
