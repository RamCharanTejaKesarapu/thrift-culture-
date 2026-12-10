"use client";

import React, { useEffect, useState } from "react";
import { Cpu, Eye, RefreshCw, Sparkles } from "lucide-react";
import { useStore } from "@/context/StoreContext";

interface AiSettingsState {
  aiEnabled: boolean;
  visualSearchEnabled: boolean;
  personalizationEnabled: boolean;
  aiProvider: string;
  aiModel: string;
  stylistRateLimitPerMin: number;
  visualRateLimitPerMin: number;
}

interface UsageLogItem {
  id: string;
  feature: string;
  provider: string;
  model: string;
  latencyMs: number;
  success: boolean;
  errorMessage: string | null;
  resultsCount: number;
  createdAt: string;
}

export function AdminAiVisualTab() {
  const { showToast } = useStore();
  const [settings, setSettings] = useState<AiSettingsState | null>(null);
  const [indexStats, setIndexStats] = useState({
    totalActive: 0,
    indexedCount: 0,
    coveragePercent: 0,
  });
  const [usageSummary, setUsageSummary] = useState<{
    totalRequests: number;
    errorCount: number;
    avgLatencyMs: number;
    recentLogs: UsageLogItem[];
  }>({ totalRequests: 0, errorCount: 0, avgLatencyMs: 0, recentLogs: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reindexing, setReindexing] = useState(false);

  async function reload() {
    const res = await fetch("/api/admin/ai-config", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setSettings(d.settings);
      setIndexStats(d.visualIndexStats);
      setUsageSummary(d.usageSummary);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/ai-config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        if (d) {
          setSettings(d.settings);
          setIndexStats(d.visualIndexStats);
          setUsageSummary(d.usageSummary);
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

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/ai-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        showToast("AI & Personalization configuration saved", "success");
        await reload();
      } else {
        showToast("Could not update settings", "error");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleReindexVisual() {
    setReindexing(true);
    try {
      const res = await fetch("/api/admin/ai-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REINDEX_VISUAL" }),
      });
      const d = await res.json();
      if (res.ok) {
        showToast(`Indexed visual attributes for ${d.indexedCount} products`, "success");
        await reload();
      }
    } finally {
      setReindexing(false);
    }
  }

  if (loading || !settings) {
    return <p className="text-xs text-neutral-500">Loading AI &amp; Visual Search telemetry...</p>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold uppercase tracking-wider">
          AI Stylist, Visual Search &amp; Personalization Controls
        </h2>
        <p className="text-xs text-neutral-500">
          Manage AI provider routing, feature toggles, request rate limits, visual catalog embeddings, and execution telemetry.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="border border-neutral-200 bg-white p-4">
          <span className="text-[10px] font-bold text-neutral-500 uppercase">AI Requests (Recent)</span>
          <p className="mt-1 text-2xl font-bold">{usageSummary.totalRequests}</p>
        </div>
        <div className="border border-neutral-200 bg-white p-4">
          <span className="text-[10px] font-bold text-neutral-500 uppercase">Avg Latency</span>
          <p className="mt-1 text-2xl font-bold">{usageSummary.avgLatencyMs} ms</p>
        </div>
        <div className="border border-neutral-200 bg-white p-4">
          <span className="text-[10px] font-bold text-neutral-500 uppercase">AI Errors</span>
          <p className="mt-1 text-2xl font-bold text-[#E50010]">{usageSummary.errorCount}</p>
        </div>
        <div className="border border-neutral-200 bg-white p-4">
          <span className="text-[10px] font-bold text-neutral-500 uppercase">Visual Index Coverage</span>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {indexStats.indexedCount}/{indexStats.totalActive} ({indexStats.coveragePercent}%)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Provider Config Form */}
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-6 border border-neutral-200 bg-white p-6 space-y-4 text-xs"
        >
          <h3 className="font-bold uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="h-4 w-4" /> AI Provider &amp; Feature Configuration
          </h3>

          <label className="flex items-center justify-between cursor-pointer">
            <span>Enable AI Fashion Stylist</span>
            <input
              type="checkbox"
              checked={settings.aiEnabled}
              onChange={(e) => setSettings({ ...settings, aiEnabled: e.target.checked })}
              className="accent-[#0A0A0A]"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Enable Visual Product Search</span>
            <input
              type="checkbox"
              checked={settings.visualSearchEnabled}
              onChange={(e) =>
                setSettings({ ...settings, visualSearchEnabled: e.target.checked })
              }
              className="accent-[#0A0A0A]"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Enable Personalized Recommendations Feed</span>
            <input
              type="checkbox"
              checked={settings.personalizationEnabled}
              onChange={(e) =>
                setSettings({ ...settings, personalizationEnabled: e.target.checked })
              }
              className="accent-[#0A0A0A]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 border-t pt-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-neutral-500">
                Active AI Provider
              </label>
              <select
                value={settings.aiProvider}
                onChange={(e) => setSettings({ ...settings, aiProvider: e.target.value })}
                className="mt-1 w-full border border-neutral-300 px-2.5 py-2 text-xs"
              >
                <option value="GEMINI">GEMINI (w/ Catalog Fallback)</option>
                <option value="CATALOG_ONLY">Deterministic Catalog Engine Only</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-neutral-500">
                Gemini Model Name
              </label>
              <select
                value={settings.aiModel}
                onChange={(e) => setSettings({ ...settings, aiModel: e.target.value })}
                className="mt-1 w-full border border-neutral-300 px-2.5 py-2 text-xs"
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-neutral-500">
                Stylist Rate Limit / min
              </label>
              <input
                type="number"
                min={5}
                value={settings.stylistRateLimitPerMin}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    stylistRateLimitPerMin: Number(e.target.value) || 25,
                  })
                }
                className="mt-1 w-full border border-neutral-300 px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-neutral-500">
                Visual Rate Limit / min
              </label>
              <input
                type="number"
                min={3}
                value={settings.visualRateLimitPerMin}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    visualRateLimitPerMin: Number(e.target.value) || 15,
                  })
                }
                className="mt-1 w-full border border-neutral-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#0A0A0A] py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
          >
            {saving ? "Saving..." : "Save AI Configuration"}
          </button>
        </form>

        {/* Visual Index Management */}
        <div className="lg:col-span-6 border border-neutral-200 bg-white p-6 space-y-4 text-xs flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Eye className="h-4 w-4" /> Visual Product Search Indexing
            </h3>
            <p className="text-neutral-600 leading-relaxed">
              Precomputes structured color hex vectors, garment silhouettes, fabric attributes, and category tokens for every active catalog product into{" "}
              <code className="font-mono">Product.visualAttributesJson</code> for rapid zero-retention visual matching.
            </p>
            <div className="bg-[#F7F7F5] p-4 space-y-1">
              <p>
                <strong>Active Products:</strong> {indexStats.totalActive}
              </p>
              <p>
                <strong>Indexed With Visual Vectors:</strong> {indexStats.indexedCount} (
                {indexStats.coveragePercent}%)
              </p>
              <p>
                <strong>Image Privacy Policy:</strong> Ephemeral in-memory buffer analysis only (0 bytes written to disk).
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={reindexing}
            onClick={handleReindexVisual}
            className="inline-flex w-full items-center justify-center gap-2 bg-[#0A0A0A] py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase hover:bg-neutral-800"
          >
            <RefreshCw className={`h-4 w-4 ${reindexing ? "animate-spin" : ""}`} />
            {reindexing ? "Reindexing Catalog..." : "Reindex Catalog Visual Vectors"}
          </button>
        </div>
      </div>

      {/* AI Execution Logs */}
      <div className="border border-neutral-200 bg-white p-6 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
          <Cpu className="h-4 w-4" /> Recent AI Execution Logs
        </h3>
        {usageSummary.recentLogs.length === 0 ? (
          <p className="text-xs text-neutral-500">No AI requests logged yet.</p>
        ) : (
          <div className="overflow-x-auto max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
                <tr>
                  <th className="p-2">Feature</th>
                  <th className="p-2">Provider</th>
                  <th className="p-2">Model</th>
                  <th className="p-2">Latency</th>
                  <th className="p-2">Results</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {usageSummary.recentLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-2 font-mono">{l.feature}</td>
                    <td className="p-2">{l.provider}</td>
                    <td className="p-2 font-mono text-[11px]">{l.model}</td>
                    <td className="p-2">{l.latencyMs} ms</td>
                    <td className="p-2">{l.resultsCount}</td>
                    <td className="p-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                          l.success ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-[#E50010]"
                        }`}
                      >
                        {l.success ? "OK" : l.errorMessage || "ERROR"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
