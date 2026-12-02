"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  FileText,
  PlusCircle,
  User as UserIcon,
  Download,
  Eye,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Upload,
} from "lucide-react";
import { DashboardShell, NavItem } from "@/components/layout/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import { RTI_CATEGORIES, RTI_STATUSES } from "@/types/rti";
import { formatDate, formatDateTime } from "@/lib/utils";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  mobile: string;
  address: string;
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
  additionalInfoRequest?: string;
  departmentId?: {
    _id: string;
    name: string;
    code: string;
    contactEmail: string;
    description?: string;
  } | null;
  aiClassification?: {
    category: string;
    keywords: string[];
    recommendedDepartmentName: string;
    confidenceScore: number;
    reasoning: string;
  } | null;
  documents: {
    id: string;
    originalName: string;
    sizeBytes: number;
  }[];
  statusHistory: {
    status: string;
    changedByRole: string;
    remarks?: string;
    timestamp: string;
  }[];
}

interface OfficialResponse {
  id: string;
  responseContent: string;
  approvedAt: string;
  sentAt: string;
  officerId?: { name: string; email: string } | null;
}

export default function CitizenDashboardPage() {
  const [activeTab, setActiveTab] = useState("applications");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [applications, setApplications] = useState<RtiApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Submit RTI Form
  const [submitForm, setSubmitForm] = useState({
    subject: "",
    category: RTI_CATEGORIES[0] as string,
    description: "",
    applicantName: "",
    applicantEmail: "",
    applicantMobile: "",
    applicantAddress: "",
  });
  const [files, setFiles] = useState<FileList | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  // Detail Modal
  const [selectedApp, setSelectedApp] = useState<RtiApp | null>(null);
  const [selectedResponse, setSelectedResponse] =
    useState<OfficialResponse | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Profile Update
  const [profileForm, setProfileForm] = useState({
    name: "",
    mobile: "",
    address: "",
  });
  const [profileMsg, setProfileMsg] = useState("");

  const loadProfile = useCallback(async () => {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { user: UserProfile };
    setProfile(data.user);
    setProfileForm({
      name: data.user.name,
      mobile: data.user.mobile,
      address: data.user.address,
    });
    setSubmitForm((prev) => ({
      ...prev,
      applicantName: prev.applicantName || data.user.name,
      applicantEmail: prev.applicantEmail || data.user.email,
      applicantMobile: prev.applicantMobile || data.user.mobile,
      applicantAddress: prev.applicantAddress || data.user.address,
    }));
  }, []);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "8",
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

  async function handleSubmitRti(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    setSubmitSuccess(null);
    setSubmitting(true);

    try {
      const formData = new FormData();
      Object.entries(submitForm).forEach(([k, v]) => formData.append(k, v));
      if (files) {
        Array.from(files).forEach((f) => formData.append("documents", f));
      }

      const res = await fetch("/api/rti", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        error?: string;
        application?: RtiApp;
        aiWarning?: string;
      };
      if (!res.ok) {
        setSubmitError(data.error || "Failed to submit RTI application.");
        return;
      }

      setSubmitSuccess(
        `Submitted ${data.application?.applicationNumber}! ${
          data.application?.aiClassification
            ? `AI categorized under "${data.application.aiClassification.category}" and recommended ${data.application.aiClassification.recommendedDepartmentName}.`
            : data.aiWarning || ""
        }`
      );
      setSubmitForm((prev) => ({
        ...prev,
        subject: "",
        description: "",
      }));
      setFiles(null);
      await loadApplications();
    } catch {
      setSubmitError("Network error while submitting RTI.");
    } finally {
      setSubmitting(false);
    }
  }

  async function openDetails(appId: string) {
    const res = await fetch(`/api/rti/${appId}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      application: RtiApp;
      response: OfficialResponse | null;
    };
    setSelectedApp(data.application);
    setSelectedResponse(data.response);
    setDetailOpen(true);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg("");
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profileForm),
    });
    if (res.ok) {
      setProfileMsg("Profile updated successfully.");
      await loadProfile();
    } else {
      setProfileMsg("Failed to update profile.");
    }
  }

  const navItems: NavItem[] = [
    {
      id: "applications",
      label: "My RTI Applications",
      icon: <FileText className="h-4 w-4" />,
    },
    {
      id: "submit",
      label: "Submit New RTI",
      icon: <PlusCircle className="h-4 w-4" />,
    },
    {
      id: "profile",
      label: "My Profile",
      icon: <UserIcon className="h-4 w-4" />,
    },
  ];

  const respondedCount = applications.filter(
    (a) => a.status === "Responded" || a.status === "Closed"
  ).length;
  const actionRequiredCount = applications.filter(
    (a) => a.status === "Additional Information Required"
  ).length;

  return (
    <DashboardShell
      title="Citizen RTI Portal"
      roleLabel="Citizen"
      userName={profile?.name || "Citizen"}
      userEmail={profile?.email || ""}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={(q) => {
        setSearchQuery(q);
        setPage(1);
      }}
    >
      {/* Summary Cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Visible Applications
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {applications.length}
              </p>
            </div>
            <FileText className="h-8 w-8 text-blue-600/80" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">In Progress</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {applications.length - respondedCount}
              </p>
            </div>
            <Clock className="h-8 w-8 text-amber-500/80" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Responses Ready
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {respondedCount}
              </p>
            </div>
            <CheckCircle2 className="h-8 w-8 text-emerald-600/80" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Action Required
              </p>
              <p className="mt-1 text-2xl font-bold text-orange-700">
                {actionRequiredCount}
              </p>
            </div>
            <AlertCircle className="h-8 w-8 text-orange-500/80" />
          </CardContent>
        </Card>
      </div>

      {/* Tab: My Applications */}
      {activeTab === "applications" && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Submitted RTI Applications</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-48 h-9 text-xs"
              >
                <option value="ALL">All Statuses</option>
                {RTI_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </Select>
              <Button size="sm" onClick={() => setActiveTab("submit")}>
                <PlusCircle className="h-4 w-4" />
                New RTI
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : applications.length === 0 ? (
              <div className="py-12 text-center">
                <FileText className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  No RTI applications found
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Submit your first Right to Information application to get started.
                </p>
                <Button
                  size="sm"
                  className="mt-4"
                  onClick={() => setActiveTab("submit")}
                >
                  File an RTI Application
                </Button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-3 pr-4">RTI Number</th>
                        <th className="py-3 pr-4">Subject</th>
                        <th className="py-3 pr-4">Department</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4">Submitted</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {applications.map((app) => (
                        <tr key={app.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-blue-700">
                            {app.applicationNumber}
                          </td>
                          <td className="py-3.5 pr-4 max-w-xs truncate font-medium text-slate-900">
                            {app.subject}
                          </td>
                          <td className="py-3.5 pr-4 text-xs text-slate-600">
                            {app.departmentId?.name ||
                              (app.aiClassification
                                ? `AI: ${app.aiClassification.recommendedDepartmentName}`
                                : "Pending Assignment")}
                          </td>
                          <td className="py-3.5 pr-4">
                            <StatusBadge status={app.status} />
                          </td>
                          <td className="py-3.5 pr-4 text-xs text-slate-500">
                            {formatDate(app.submittedAt)}
                          </td>
                          <td className="py-3.5 text-right space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openDetails(app.id)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Track
                            </Button>
                            {app.status === "Responded" && (
                              <a
                                href={`/api/rti/${app.id}/response/download`}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-teal-600 px-3 text-xs font-medium text-white hover:bg-teal-700"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Response
                              </a>
                            )}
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
      )}

      {/* Tab: Submit New RTI */}
      {activeTab === "submit" && (
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-teal-600" />
              Submit New RTI Application
            </CardTitle>
            <p className="text-xs text-slate-500">
              Gemini AI will automatically categorize your request and recommend
              the relevant government department.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitRti} className="space-y-4">
              {submitError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {submitError}
                </div>
              )}
              {submitSuccess && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                  {submitSuccess}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Application Category
                  </label>
                  <Select
                    value={submitForm.category}
                    onChange={(e) =>
                      setSubmitForm({ ...submitForm, category: e.target.value })
                    }
                  >
                    {RTI_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Applicant Name
                  </label>
                  <Input
                    required
                    value={submitForm.applicantName}
                    onChange={(e) =>
                      setSubmitForm({
                        ...submitForm,
                        applicantName: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Applicant Email
                  </label>
                  <Input
                    type="email"
                    required
                    value={submitForm.applicantEmail}
                    onChange={(e) =>
                      setSubmitForm({
                        ...submitForm,
                        applicantEmail: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Applicant Mobile
                  </label>
                  <Input
                    required
                    value={submitForm.applicantMobile}
                    onChange={(e) =>
                      setSubmitForm({
                        ...submitForm,
                        applicantMobile: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Postal Address
                </label>
                <Input
                  required
                  value={submitForm.applicantAddress}
                  onChange={(e) =>
                    setSubmitForm({
                      ...submitForm,
                      applicantAddress: e.target.value,
                    })
                  }
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  RTI Subject
                </label>
                <Input
                  required
                  minLength={5}
                  value={submitForm.subject}
                  onChange={(e) =>
                    setSubmitForm({ ...submitForm, subject: e.target.value })
                  }
                  placeholder="e.g., Details of municipal road repair tender for Ward 12"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Detailed RTI Questions
                </label>
                <Textarea
                  required
                  minLength={20}
                  value={submitForm.description}
                  onChange={(e) =>
                    setSubmitForm({ ...submitForm, description: e.target.value })
                  }
                  placeholder="List your specific information requests clearly (1, 2, 3...)"
                  className="min-h-[140px]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Supporting Documents (Optional — PDF, JPG, PNG, max 5 MB each)
                </label>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 hover:bg-slate-100">
                  <Upload className="h-4 w-4 text-blue-700" />
                  <span>
                    {files && files.length > 0
                      ? `${files.length} file(s) selected`
                      : "Click to select PDF, JPG, or PNG files"}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setFiles(e.target.files)}
                    className="hidden"
                  />
                </label>
              </div>

              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Submitting & Running AI Analysis..."
                  : "Submit RTI Application"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Tab: Profile */}
      {activeTab === "profile" && (
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Citizen Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {profileMsg && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                  {profileMsg}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <Input
                  required
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, name: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mobile Number
                </label>
                <Input
                  required
                  value={profileForm.mobile}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, mobile: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Postal Address
                </label>
                <Textarea
                  required
                  value={profileForm.address}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, address: e.target.value })
                  }
                />
              </div>
              <Button type="submit">Save Profile</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Application Detail Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={
          selectedApp
            ? `${selectedApp.applicationNumber} — Tracking & Details`
            : "RTI Details"
        }
      >
        {selectedApp && (
          <div className="space-y-6 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={selectedApp.status} />
              <span className="text-xs text-slate-500">
                Submitted: {formatDateTime(selectedApp.submittedAt)}
              </span>
            </div>

            {selectedApp.additionalInfoRequest &&
              selectedApp.status === "Additional Information Required" && (
                <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900">
                  <p className="font-semibold">Officer Requested Additional Information:</p>
                  <p className="mt-1">{selectedApp.additionalInfoRequest}</p>
                </div>
              )}

            <div>
              <h4 className="font-semibold text-slate-900">{selectedApp.subject}</h4>
              <p className="mt-2 whitespace-pre-wrap text-xs text-slate-700 leading-relaxed">
                {selectedApp.description}
              </p>
            </div>

            {selectedApp.aiClassification && (
              <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-4 text-xs">
                <p className="font-semibold text-teal-900">
                  AI Categorization & Department Recommendation
                </p>
                <p className="mt-1 text-teal-800">
                  Category: <strong>{selectedApp.aiClassification.category}</strong> |
                  Recommended:{" "}
                  <strong>
                    {selectedApp.aiClassification.recommendedDepartmentName}
                  </strong>{" "}
                  ({(selectedApp.aiClassification.confidenceScore * 100).toFixed(0)}%
                  confidence)
                </p>
                <p className="mt-1 text-teal-700">
                  {selectedApp.aiClassification.reasoning}
                </p>
              </div>
            )}

            {selectedApp.departmentId && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
                <p className="font-semibold text-slate-900">
                  Assigned Department: {selectedApp.departmentId.name} (
                  {selectedApp.departmentId.code})
                </p>
                <p className="mt-1 text-slate-600">
                  Contact: {selectedApp.departmentId.contactEmail}
                </p>
              </div>
            )}

            {selectedApp.documents?.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-900 mb-2">
                  Uploaded Supporting Documents
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedApp.documents.map((doc) => (
                    <a
                      key={doc.id}
                      href={`/api/files/${selectedApp.id}/${doc.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {doc.originalName}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {selectedResponse && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    Official Approved RTI Response
                  </p>
                  <a
                    href={`/api/rti/${selectedApp.id}/response/download`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Letter
                  </a>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-xs text-slate-800 leading-relaxed">
                  {selectedResponse.responseContent}
                </p>
                <p className="mt-2 text-[11px] text-emerald-700">
                  Approved by {selectedResponse.officerId?.name || "PIO"} on{" "}
                  {formatDateTime(selectedResponse.sentAt)}
                </p>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-slate-900 mb-2">
                Application Status History
              </p>
              <div className="space-y-2 border-l-2 border-blue-200 pl-3">
                {selectedApp.statusHistory?.map((entry, idx) => (
                  <div key={idx} className="text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {entry.status}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(entry.timestamp)}
                      </span>
                    </div>
                    {entry.remarks && (
                      <p className="text-slate-600">{entry.remarks}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
