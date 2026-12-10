"use client";

import React, { useEffect, useState } from "react";
import { Cpu, Download, FileSpreadsheet, ShieldCheck, Upload } from "lucide-react";
import { useStore } from "@/context/StoreContext";

interface BackgroundJobItem {
  id: string;
  type: string;
  status: string;
  attempts: number;
  resultSummary: string | null;
  createdAt: string;
}

interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  detailsJson: string | null;
  createdAt: string;
  admin: { name: string; email: string; role: string };
}

interface AdminStaffItem {
  id: string;
  name: string;
  email: string;
  role: string;
  adminProfile: { department: string; permissions: string } | null;
}

const SINGLE_JOB_TYPES = [
  "ABANDONED_CART_REMINDERS",
  "BACK_IN_STOCK_SCAN",
  "PRICE_DROP_SCAN",
  "PROCESS_SCHEDULED_CAMPAIGNS",
  "EXPIRE_LOYALTY_POINTS",
  "RETRY_FAILED_EMAILS",
  "LOW_STOCK_WARNING",
  "DAILY_SALES_REPORT",
  "CLEANUP_RETENTION",
];

interface CampaignItem {
  id: string;
  title: string;
  subject: string;
  targetSegment: string;
  channel: string;
  status: string;
  deliveredCount: number;
  failedCount: number;
}

export function AdminOperationsTab() {
  const { showToast } = useStore();
  const [jobs, setJobs] = useState<BackgroundJobItem[]>([]);
  const [activeAlertsCount, setActiveAlertsCount] = useState(0);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [admins, setAdmins] = useState<AdminStaffItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [deliveryStats, setDeliveryStats] = useState({ sentEmailsCount: 0, failedEmailsCount: 0 });
  const [loading, setLoading] = useState(true);
  const [runningJobs, setRunningJobs] = useState(false);

  const [csvInput, setCsvInput] = useState("");
  const [bulkImageUrl, setBulkImageUrl] = useState("");
  const [bulkProductIds, setBulkProductIds] = useState("");

  // Campaign scheduler form
  const [campTitle, setCampTitle] = useState("");
  const [campSubject, setCampSubject] = useState("");
  const [campBody, setCampBody] = useState("");
  const [campSegment, setCampSegment] = useState("ALL");

  async function reload() {
    const [jbRes, auRes, cmRes] = await Promise.all([
      fetch("/api/admin/jobs", { cache: "no-store" }),
      fetch("/api/admin/audit-logs", { cache: "no-store" }),
      fetch("/api/admin/campaigns", { cache: "no-store" }),
    ]);
    if (jbRes.ok) {
      const d = await jbRes.json();
      setJobs(d.jobs || []);
      setActiveAlertsCount(d.activeAlertsCount || 0);
    }
    if (auRes.ok) {
      const d = await auRes.json();
      setAuditLogs(d.logs || []);
      setAdmins(d.admins || []);
    }
    if (cmRes.ok) {
      const d = await cmRes.json();
      setCampaigns(d.campaigns || []);
      if (d.deliveryStats) setDeliveryStats(d.deliveryStats);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/jobs", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/audit-logs", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/campaigns", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([jb, au, cm]) => {
        if (!active) return;
        if (jb) {
          setJobs(jb.jobs || []);
          setActiveAlertsCount(jb.activeAlertsCount || 0);
        }
        if (au) {
          setAuditLogs(au.logs || []);
          setAdmins(au.admins || []);
        }
        if (cm) {
          setCampaigns(cm.campaigns || []);
          if (cm.deliveryStats) setDeliveryStats(cm.deliveryStats);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: campTitle,
        subject: campSubject,
        bodyHtml: campBody,
        targetSegment: campSegment,
        channel: "BOTH",
        sendNow: true,
      }),
    });
    if (res.ok) {
      showToast("Notification campaign dispatched!", "success");
      setCampTitle("");
      setCampSubject("");
      setCampBody("");
      await reload();
    } else {
      const d = await res.json();
      showToast(d.error || "Could not launch campaign", "error");
    }
  }

  async function handleRunAllJobs() {
    setRunningJobs(true);
    try {
      const res = await fetch("/api/admin/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RUN_ALL" }),
      });
      if (res.ok) {
        showToast("Automation cycle executed", "success");
        await reload();
      }
    } finally {
      setRunningJobs(false);
    }
  }

  async function handleRunSingleJob(type: string) {
    setRunningJobs(true);
    try {
      const res = await fetch("/api/admin/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RUN_SINGLE", type }),
      });
      if (res.ok) {
        showToast(`Executed ${type}`, "success");
        await reload();
      }
    } finally {
      setRunningJobs(false);
    }
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/import-export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv: csvInput }),
    });
    const d = await res.json();
    if (res.ok) {
      showToast(d.message || "CSV imported", "success");
      setCsvInput("");
      await reload();
    } else {
      showToast(d.error || "CSV import failed", "error");
    }
  }

  async function handleBulkImageAppend(e: React.FormEvent) {
    e.preventDefault();
    const ids = bulkProductIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.length === 0 || !bulkImageUrl.trim()) return;
    const res = await fetch("/api/admin/import-export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "BULK_ADD_IMAGE",
        productIds: ids,
        imageUrl: bulkImageUrl.trim(),
      }),
    });
    const d = await res.json();
    if (res.ok) {
      showToast(d.message || "Images appended", "success");
      setBulkImageUrl("");
      setBulkProductIds("");
      await reload();
    } else {
      showToast(d.error || "Bulk image operation failed", "error");
    }
  }

  if (loading) {
    return <p className="text-xs text-neutral-500">Loading automation queue and audit ledger...</p>;
  }

  return (
    <div className="space-y-8">
      {/* Background Automation Jobs */}
      <div className="border border-neutral-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Cpu className="h-4 w-4" /> Automation Jobs Queue &amp; Monitoring
            </h3>
            <p className="text-[11px] text-neutral-500 mt-1">
              Active Shopper Alerts Subscribed: <strong>{activeAlertsCount}</strong> &bull;
              External trigger endpoint: <code className="font-mono">POST /api/jobs/run</code> (secured via <code className="font-mono">CRON_SECRET</code>).
            </p>
          </div>
          <button
            type="button"
            disabled={runningJobs}
            onClick={handleRunAllJobs}
            className="bg-[#0A0A0A] px-5 py-2.5 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase hover:bg-neutral-800 disabled:opacity-50"
          >
            {runningJobs ? "Running..." : "Run Full Automation Cycle"}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SINGLE_JOB_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              disabled={runningJobs}
              onClick={() => handleRunSingleJob(t)}
              className="border border-neutral-300 px-2.5 py-1 text-[10px] font-bold uppercase hover:border-[#0A0A0A]"
            >
              Trigger {t.replaceAll("_", " ")}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
              <tr>
                <th className="p-2">Job Type</th>
                <th className="p-2">Status</th>
                <th className="p-2">Attempts</th>
                <th className="p-2">Result Summary</th>
                <th className="p-2">Run Time</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="p-2 font-mono font-semibold">{j.type}</td>
                  <td className="p-2">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                        j.status === "COMPLETED"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {j.status}
                    </span>
                  </td>
                  <td className="p-2">{j.attempts}</td>
                  <td className="p-2 text-neutral-600">{j.resultSummary || "—"}</td>
                  <td className="p-2 text-neutral-400">
                    {new Date(j.createdAt).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bulk CSV Import/Export & Bulk Images */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="border border-neutral-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
              <FileSpreadsheet className="h-4 w-4" /> Bulk CSV Export &amp; Import
            </h3>
            <div className="flex gap-2">
              <a
                href="/api/admin/import-export?type=products"
                className="inline-flex items-center gap-1 border border-[#0A0A0A] px-2.5 py-1 text-[10px] font-bold uppercase"
              >
                <Download className="h-3 w-3" /> Products CSV
              </a>
              <a
                href="/api/admin/import-export?type=orders"
                className="inline-flex items-center gap-1 border border-[#0A0A0A] px-2.5 py-1 text-[10px] font-bold uppercase"
              >
                <Download className="h-3 w-3" /> Orders CSV
              </a>
            </div>
          </div>

          <form onSubmit={handleCsvImport} className="space-y-2.5">
            <label className="block text-[11px] font-semibold text-neutral-600">
              Batch Price/Discount CSV (<code className="font-mono">slug,basePrice,discountPercent</code>)
            </label>
            <textarea
              required
              rows={4}
              value={csvInput}
              onChange={(e) => setCsvInput(e.target.value)}
              placeholder={"ivory-tailored-oversized-linen-blazer,3499,15"}
              className="w-full border border-neutral-300 p-2.5 font-mono text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 bg-[#0A0A0A] px-4 py-2 text-[11px] font-bold text-[#F5F0E6] uppercase"
            >
              <Upload className="h-3.5 w-3.5" /> Apply CSV Updates
            </button>
          </form>
        </div>

        <form
          onSubmit={handleBulkImageAppend}
          className="border border-neutral-200 bg-white p-6 space-y-3"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Bulk Secondary Image Operations
          </h3>
          <p className="text-xs text-neutral-500">
            Attach a lookbook or detail studio photograph URL across multiple comma-separated product IDs simultaneously.
          </p>
          <input
            required
            value={bulkProductIds}
            onChange={(e) => setBulkProductIds(e.target.value)}
            placeholder="Comma-separated Product IDs"
            className="w-full border border-neutral-300 px-3 py-2 text-xs"
          />
          <input
            required
            value={bulkImageUrl}
            onChange={(e) => setBulkImageUrl(e.target.value)}
            placeholder="/images/hero-womens.jpg or https://..."
            className="w-full border border-neutral-300 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="bg-[#0A0A0A] px-4 py-2 text-[11px] font-bold text-[#F5F0E6] uppercase"
          >
            Append Bulk Image
          </button>
        </form>
      </div>

      {/* Notification Campaigns & Delivery Monitor */}
      <div className="border border-neutral-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Notification Campaigns &amp; Delivery Health
          </h3>
          <span className="text-[11px] text-neutral-500">
            Delivered: <strong className="text-emerald-700">{deliveryStats.sentEmailsCount}</strong> &bull;
            Failed Queue: <strong className="text-[#E50010]">{deliveryStats.failedEmailsCount}</strong>
          </span>
        </div>

        <form onSubmit={handleCreateCampaign} className="grid grid-cols-1 gap-3 md:grid-cols-4 text-xs">
          <input
            required
            value={campTitle}
            onChange={(e) => setCampTitle(e.target.value)}
            placeholder="Campaign Title"
            className="border border-neutral-300 px-3 py-2"
          />
          <input
            required
            value={campSubject}
            onChange={(e) => setCampSubject(e.target.value)}
            placeholder="Email Subject Line"
            className="border border-neutral-300 px-3 py-2"
          />
          <select
            value={campSegment}
            onChange={(e) => setCampSegment(e.target.value)}
            className="border border-neutral-300 px-3 py-2"
          >
            <option value="ALL">All Consented Customers</option>
            <option value="SILVER_PLUS">Silver, Gold &amp; Obsidian Tiers</option>
            <option value="VIP">Gold &amp; Obsidian VIPs</option>
          </select>
          <button
            type="submit"
            className="bg-[#0A0A0A] px-4 py-2 text-[11px] font-bold text-[#F5F0E6] uppercase"
          >
            Send Targeted Drop
          </button>
          <input
            required
            value={campBody}
            onChange={(e) => setCampBody(e.target.value)}
            placeholder="Campaign message body (opt-in subscribers & in-app inbox only)..."
            className="md:col-span-4 border border-neutral-300 px-3 py-2"
          />
        </form>

        {campaigns.length > 0 && (
          <div className="divide-y text-xs">
            {campaigns.slice(0, 5).map((cm) => (
              <div key={cm.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-bold">{cm.title}</span> &bull;{" "}
                  <span className="text-neutral-500">{cm.targetSegment}</span>
                </div>
                <span>
                  {cm.status} ({cm.deliveredCount} delivered / {cm.failedCount} failed)
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* RBAC Permissions & Audit Log */}
      <div className="border border-neutral-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" /> Admin Team Permissions &amp; Audit Trail
          </h3>
          <span className="text-[11px] text-neutral-500">
            {admins.length} Active Staff Account(s)
          </span>
        </div>

        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
              <tr>
                <th className="p-2">Admin</th>
                <th className="p-2">Action</th>
                <th className="p-2">Entity</th>
                <th className="p-2">Details</th>
                <th className="p-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="p-2 font-semibold">{log.admin.name}</td>
                  <td className="p-2 font-mono">{log.action}</td>
                  <td className="p-2">{log.entityType}</td>
                  <td className="p-2 font-mono text-[10px] text-neutral-500 max-w-xs truncate">
                    {log.detailsJson || "—"}
                  </td>
                  <td className="p-2 text-neutral-400">
                    {new Date(log.createdAt).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
