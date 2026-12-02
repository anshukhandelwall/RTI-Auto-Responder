"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  BarChart3,
  Building2,
  FileText,
  Settings,
  ShieldAlert,
  Users,
  Plus,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { DashboardShell, NavItem } from "@/components/layout/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { RTI_CATEGORIES, RTI_STATUSES } from "@/types/rti";
import { formatDateTime } from "@/lib/utils";

interface AnalyticsData {
  summary: {
    totalCitizens: number;
    totalOfficers: number;
    totalApplications: number;
    pendingApplications: number;
    approvedApplications: number;
    rejectedApplications: number;
    totalDrafts: number;
    approvedDrafts: number;
  };
  departmentStats: {
    departmentId: string;
    name: string;
    code: string;
    total: number;
    responded: number;
    pending: number;
  }[];
  statusBreakdown: { status: string; count: number }[];
}

interface DepartmentItem {
  id: string;
  name: string;
  code: string;
  description: string;
  categories: string[];
  contactEmail: string;
  isActive: boolean;
}

interface UserItem {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: string;
  isActive: boolean;
  departmentId?: { _id: string; name: string; code: string } | null;
}

interface RtiItem {
  id: string;
  applicationNumber: string;
  subject: string;
  applicantName: string;
  status: string;
  submittedAt: string;
  departmentId?: { _id: string; name: string; code: string } | null;
  assignedOfficerId?: { _id: string; name: string; email: string } | null;
  aiClassification?: {
    recommendedDepartmentId?: string;
    recommendedDepartmentName?: string;
    confidenceScore: number;
  } | null;
}

interface AuditLogItem {
  id: string;
  action: string;
  resource: string;
  resourceId: string;
  timestamp: string;
  userId?: { name: string; email: string; role: string } | null;
}

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState("analytics");
  const [adminProfile, setAdminProfile] = useState<{ name: string; email: string } | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [applications, setApplications] = useState<RtiItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Assign Modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignApp, setAssignApp] = useState<RtiItem | null>(null);
  const [assignDeptId, setAssignDeptId] = useState("");
  const [assignOfficerId, setAssignOfficerId] = useState("");

  // New Department Form
  const [deptForm, setDeptForm] = useState({
    name: "",
    code: "",
    description: "",
    contactEmail: "",
    category: RTI_CATEGORIES[0] as string,
  });

  // New Officer Form
  const [officerForm, setOfficerForm] = useState({
    name: "",
    email: "",
    password: "",
    mobile: "",
    departmentId: "",
  });

  // System Settings
  const [settings, setSettings] = useState({
    autoAssignHighConfidence: false,
    confidenceThreshold: 0.85,
    maxUploadSizeMb: 5,
    slaDays: 30,
    aiDraftDisclaimer: "",
  });
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const loadAll = useCallback(async () => {
    const [meRes, analyticsRes, rtiRes, deptRes, usersRes, logsRes, settingsRes] =
      await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/admin/analytics", { cache: "no-store" }),
        fetch(
          `/api/rti?limit=30&status=${encodeURIComponent(
            statusFilter
          )}&search=${encodeURIComponent(searchQuery)}`,
          { cache: "no-store" }
        ),
        fetch("/api/departments?includeInactive=true", { cache: "no-store" }),
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/audit-logs?limit=25", { cache: "no-store" }),
        fetch("/api/admin/settings", { cache: "no-store" }),
      ]);

    if (meRes.ok) {
      const d = (await meRes.json()) as { user: { name: string; email: string } };
      setAdminProfile(d.user);
    }
    if (analyticsRes.ok) {
      setAnalytics((await analyticsRes.json()) as AnalyticsData);
    }
    if (rtiRes.ok) {
      const d = (await rtiRes.json()) as { applications: RtiItem[] };
      setApplications(d.applications || []);
    }
    if (deptRes.ok) {
      const d = (await deptRes.json()) as { departments: DepartmentItem[] };
      setDepartments(d.departments || []);
      if (d.departments?.length > 0 && !officerForm.departmentId) {
        setOfficerForm((prev) => ({ ...prev, departmentId: d.departments[0].id }));
      }
    }
    if (usersRes.ok) {
      const d = (await usersRes.json()) as { users: UserItem[] };
      setUsers(d.users || []);
    }
    if (logsRes.ok) {
      const d = (await logsRes.json()) as { logs: AuditLogItem[] };
      setAuditLogs(d.logs || []);
    }
    if (settingsRes.ok) {
      const d = (await settingsRes.json()) as {
        settings: typeof settings;
      };
      if (d.settings) {
        setSettings({
          autoAssignHighConfidence: d.settings.autoAssignHighConfidence,
          confidenceThreshold: d.settings.confidenceThreshold,
          maxUploadSizeMb: d.settings.maxUploadSizeMb,
          slaDays: d.settings.slaDays,
          aiDraftDisclaimer: d.settings.aiDraftDisclaimer,
        });
      }
    }
  }, [statusFilter, searchQuery, officerForm.departmentId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  function openAssignModal(app: RtiItem) {
    setAssignApp(app);
    setAssignDeptId(
      app.departmentId?._id ||
        app.aiClassification?.recommendedDepartmentId ||
        departments[0]?.id ||
        ""
    );
    setAssignOfficerId(app.assignedOfficerId?._id || "");
    setAssignModalOpen(true);
  }

  async function handleAssignSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!assignApp) return;
    const res = await fetch(`/api/rti/${assignApp.id}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        departmentId: assignDeptId,
        assignedOfficerId: assignOfficerId || undefined,
      }),
    });
    if (res.ok) {
      setAssignModalOpen(false);
      setFeedbackMsg(`Assigned ${assignApp.applicationNumber} successfully.`);
      await loadAll();
    }
  }

  async function handleCreateDepartment(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: deptForm.name,
        code: deptForm.code,
        description: deptForm.description,
        contactEmail: deptForm.contactEmail,
        categories: [deptForm.category],
      }),
    });
    if (res.ok) {
      setDeptForm({
        name: "",
        code: "",
        description: "",
        contactEmail: "",
        category: RTI_CATEGORIES[0],
      });
      setFeedbackMsg("Department created.");
      await loadAll();
    }
  }

  async function toggleDepartmentActive(dept: DepartmentItem) {
    await fetch(`/api/departments/${dept.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !dept.isActive }),
    });
    await loadAll();
  }

  async function handleCreateOfficer(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(officerForm),
    });
    if (res.ok) {
      setOfficerForm((prev) => ({
        ...prev,
        name: "",
        email: "",
        password: "",
        mobile: "",
      }));
      setFeedbackMsg("Government officer created.");
      await loadAll();
    }
  }

  async function toggleUserActive(u: UserItem) {
    await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    await loadAll();
  }

  async function deleteUser(id: string) {
    await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
    await loadAll();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      setFeedbackMsg("System settings saved.");
    }
  }

  const navItems: NavItem[] = [
    { id: "analytics", label: "Analytics Overview", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "applications", label: "All RTI Applications", icon: <FileText className="h-4 w-4" /> },
    { id: "departments", label: "Departments", icon: <Building2 className="h-4 w-4" /> },
    { id: "users", label: "Officers & Citizens", icon: <Users className="h-4 w-4" /> },
    { id: "audit", label: "Audit Logs", icon: <ShieldAlert className="h-4 w-4" /> },
    { id: "settings", label: "System Settings", icon: <Settings className="h-4 w-4" /> },
  ];

  const officers = users.filter((u) => u.role === "officer");
  const citizens = users.filter((u) => u.role === "citizen");
  const deptOfficers = officers.filter(
    (o) => !assignDeptId || o.departmentId?._id === assignDeptId
  );

  return (
    <DashboardShell
      title="Super Admin Control Center"
      roleLabel="Super Admin"
      userName={adminProfile?.name || "Super Admin"}
      userEmail={adminProfile?.email || ""}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {feedbackMsg && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {feedbackMsg}
        </div>
      )}

      {/* Tab: Analytics */}
      {activeTab === "analytics" && analytics && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {[
              { label: "Total Citizens", val: analytics.summary.totalCitizens },
              { label: "Total Officers", val: analytics.summary.totalOfficers },
              { label: "Total RTIs", val: analytics.summary.totalApplications },
              { label: "Pending RTIs", val: analytics.summary.pendingApplications },
              { label: "Approved / Sent", val: analytics.summary.approvedApplications },
              { label: "AI Drafts Approved", val: `${analytics.summary.approvedDrafts}/${analytics.summary.totalDrafts}` },
            ].map((stat) => (
              <Card key={stat.label}>
                <CardContent className="p-4">
                  <p className="text-[11px] font-medium text-slate-500">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {stat.val}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Department-wise RTI Statistics</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.departmentStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="pending" name="Pending" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="responded" name="Responded" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Applications by Status</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.statusBreakdown} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis dataKey="status" type="category" width={140} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Applications" fill="#1d4ed8" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Tab: All RTI Applications */}
      {activeTab === "applications" && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>All RTI Applications ({applications.length})</CardTitle>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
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
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 uppercase text-slate-500">
                  <th className="py-3 pr-3">RTI #</th>
                  <th className="py-3 pr-3">Subject</th>
                  <th className="py-3 pr-3">Citizen</th>
                  <th className="py-3 pr-3">Department</th>
                  <th className="py-3 pr-3">Officer</th>
                  <th className="py-3 pr-3">Status</th>
                  <th className="py-3 text-right">Assign</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <tr key={app.id}>
                    <td className="py-3 pr-3 font-mono font-semibold text-blue-700">
                      {app.applicationNumber}
                    </td>
                    <td className="py-3 pr-3 max-w-xs truncate font-medium text-slate-900">
                      {app.subject}
                    </td>
                    <td className="py-3 pr-3 text-slate-600">{app.applicantName}</td>
                    <td className="py-3 pr-3 text-slate-600">
                      {app.departmentId?.name ||
                        (app.aiClassification
                          ? `AI: ${app.aiClassification.recommendedDepartmentName}`
                          : "Unassigned")}
                    </td>
                    <td className="py-3 pr-3 text-slate-600">
                      {app.assignedOfficerId?.name || "—"}
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openAssignModal(app)}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Assign
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Tab: Departments */}
      {activeTab === "departments" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Add Department</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateDepartment} className="space-y-3 text-xs">
                <Input
                  required
                  placeholder="Department Name"
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                />
                <Input
                  required
                  placeholder="Code (e.g., PWD)"
                  value={deptForm.code}
                  onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                />
                <Input
                  type="email"
                  required
                  placeholder="Contact PIO Email"
                  value={deptForm.contactEmail}
                  onChange={(e) =>
                    setDeptForm({ ...deptForm, contactEmail: e.target.value })
                  }
                />
                <Select
                  value={deptForm.category}
                  onChange={(e) =>
                    setDeptForm({ ...deptForm, category: e.target.value })
                  }
                >
                  {RTI_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                <Textarea
                  required
                  placeholder="Department description & scope..."
                  value={deptForm.description}
                  onChange={(e) =>
                    setDeptForm({ ...deptForm, description: e.target.value })
                  }
                />
                <Button type="submit" size="sm" className="w-full">
                  <Plus className="h-3.5 w-3.5" />
                  Create Department
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Government Departments ({departments.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {departments.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {d.name}{" "}
                      <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">
                        {d.code}
                      </span>
                    </p>
                    <p className="text-slate-500">{d.contactEmail}</p>
                  </div>
                  <Button
                    size="sm"
                    variant={d.isActive ? "outline" : "teal"}
                    onClick={() => toggleDepartmentActive(d)}
                  >
                    {d.isActive ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab: Officers & Citizens */}
      {activeTab === "users" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Add Government Officer</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateOfficer} className="space-y-3 text-xs">
                  <Input
                    required
                    placeholder="Officer Full Name"
                    value={officerForm.name}
                    onChange={(e) =>
                      setOfficerForm({ ...officerForm, name: e.target.value })
                    }
                  />
                  <Input
                    type="email"
                    required
                    placeholder="Official Email"
                    value={officerForm.email}
                    onChange={(e) =>
                      setOfficerForm({ ...officerForm, email: e.target.value })
                    }
                  />
                  <Input
                    required
                    placeholder="Mobile Number"
                    value={officerForm.mobile}
                    onChange={(e) =>
                      setOfficerForm({ ...officerForm, mobile: e.target.value })
                    }
                  />
                  <Select
                    value={officerForm.departmentId}
                    onChange={(e) =>
                      setOfficerForm({
                        ...officerForm,
                        departmentId: e.target.value,
                      })
                    }
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                  <Input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Temporary Password (min 8 chars)"
                    value={officerForm.password}
                    onChange={(e) =>
                      setOfficerForm({ ...officerForm, password: e.target.value })
                    }
                  />
                  <Button type="submit" size="sm" className="w-full">
                    <Plus className="h-3.5 w-3.5" />
                    Add Officer
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Government Officers ({officers.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {officers.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{o.name}</p>
                      <p className="text-slate-500">
                        {o.email} • {o.departmentId?.name || "Unassigned"}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleUserActive(o)}
                      >
                        {o.isActive ? "Deactivate" : "Activate"}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => deleteUser(o.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Registered Citizens ({citizens.length})</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Mobile</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {citizens.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-medium">{c.name}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{c.email}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{c.mobile}</td>
                      <td className="py-2.5 pr-3">
                        {c.isActive ? "Active" : "Deactivated"}
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleUserActive(c)}
                        >
                          {c.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab: Audit Logs */}
      {activeTab === "audit" && (
        <Card>
          <CardHeader>
            <CardTitle>System Activity & Audit Logs</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 uppercase text-slate-500">
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Resource</th>
                  <th className="py-2">Resource ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="py-2.5 pr-3">
                      {log.userId
                        ? `${log.userId.name} (${log.userId.role})`
                        : "System"}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-blue-700">
                      {log.action}
                    </td>
                    <td className="py-2.5 pr-3">{log.resource}</td>
                    <td className="py-2.5 font-mono text-slate-500">
                      {log.resourceId || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Tab: System Settings */}
      {activeTab === "settings" && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Global RTI & AI System Settings</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
              <label className="flex items-center gap-2.5 font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={settings.autoAssignHighConfidence}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      autoAssignHighConfidence: e.target.checked,
                    })
                  }
                />
                Automatically assign RTIs when AI confidence meets threshold
              </label>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Confidence Threshold (0.5 - 1.0)
                  </label>
                  <Input
                    type="number"
                    step="0.05"
                    min={0.5}
                    max={1}
                    value={settings.confidenceThreshold}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        confidenceThreshold: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Max Upload Size (MB)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={settings.maxUploadSizeMb}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maxUploadSizeMb: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    RTI SLA (Days)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={60}
                    value={settings.slaDays}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        slaDays: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  AI Draft Disclaimer
                </label>
                <Textarea
                  value={settings.aiDraftDisclaimer}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      aiDraftDisclaimer: e.target.value,
                    })
                  }
                />
              </div>

              <Button type="submit" size="sm">
                Save System Settings
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Assign Application Modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title={
          assignApp
            ? `Assign ${assignApp.applicationNumber}`
            : "Assign Application"
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-700">
              Target Department
            </label>
            <Select
              value={assignDeptId}
              onChange={(e) => {
                setAssignDeptId(e.target.value);
                setAssignOfficerId("");
              }}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium text-slate-700">
              Assign Officer (Optional — defaults to department PIO)
            </label>
            <Select
              value={assignOfficerId}
              onChange={(e) => setAssignOfficerId(e.target.value)}
            >
              <option value="">Auto-select active department officer</option>
              {deptOfficers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.email})
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" className="w-full">
            Confirm Assignment & Notify Officer
          </Button>
        </form>
      </Modal>
    </DashboardShell>
  );
}
