"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LifeBuoy, MessageSquare, Send } from "lucide-react";
import { useStore } from "@/context/StoreContext";

interface TicketItem {
  id: string;
  ticketNumber: string;
  category: string;
  status: string;
  subject: string;
  orderNumber: string | null;
  createdAt: string;
  messages: Array<{
    id: string;
    senderRole: string;
    body: string;
    createdAt: string;
  }>;
}

function SupportInner() {
  const searchParams = useSearchParams();
  const { user, showToast } = useStore();
  const [tickets, setTickets] = useState<TicketItem[]>([]);

  const [category, setCategory] = useState<
    "ORDER_ISSUE" | "RETURN_REFUND" | "IN_STORE" | "SIZING" | "BILLING" | "GENERAL"
  >(searchParams.get("store") ? "IN_STORE" : searchParams.get("order") ? "ORDER_ISSUE" : "GENERAL");
  const [subject, setSubject] = useState(
    searchParams.get("order") ? `Issue with Order ${searchParams.get("order")}` : ""
  );
  const [orderNumber, setOrderNumber] = useState(searchParams.get("order") || "");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [replyText, setReplyText] = useState<Record<string, string>>({});

  async function refreshTickets() {
    const res = await fetch("/api/tickets");
    if (res.ok) {
      const data = await res.json();
      setTickets(data.tickets || []);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/tickets")
      .then((r) => (r.ok ? r.json() : { tickets: [] }))
      .then((d) => {
        if (active) setTickets(d.tickets || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          subject: subject.trim(),
          orderNumber: orderNumber.trim() || undefined,
          storeId: searchParams.get("store") || undefined,
          email: email.trim() || user?.email || undefined,
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit ticket", "error");
      } else {
        showToast(`Support Ticket ${data.ticket.ticketNumber} created`, "success");
        setSubject("");
        setMessage("");
        await refreshTickets();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReply(ticketId: string) {
    const body = (replyText[ticketId] || "").trim();
    if (!body) return;
    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId, message: body }),
    });
    if (res.ok) {
      setReplyText((prev) => ({ ...prev, [ticketId]: "" }));
      showToast("Reply sent", "success");
      await refreshTickets();
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-neutral-200 pb-8">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-neutral-500 uppercase">
          <LifeBuoy className="h-3.5 w-3.5 text-[#0A0A0A]" />
          Customer Concierge
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-[0.08em] uppercase sm:text-4xl">
          Support &amp; Order Issue Desk
        </h1>
        <p className="mt-2 max-w-xl text-sm text-neutral-600">
          Report missing items, request sizing swaps, initiate doorstep pickup returns, or message a flagship studio concierge directly.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <form
          onSubmit={handleCreateTicket}
          className="lg:col-span-5 border border-neutral-200 bg-[#F7F7F5] p-6 space-y-4 h-fit"
        >
          <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
            Open New Support Ticket
          </h2>
          <div>
            <label className="block text-[11px] font-bold uppercase text-neutral-600">
              Topic
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="mt-1 w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
            >
              <option value="ORDER_ISSUE">Order Issue / Missing Item</option>
              <option value="RETURN_REFUND">Returns &amp; Refund Status</option>
              <option value="IN_STORE">In-Store Assistance / Click &amp; Collect</option>
              <option value="SIZING">Sizing &amp; Fit Advice</option>
              <option value="BILLING">Gift Card / Loyalty / Billing</option>
              <option value="GENERAL">General Inquiry</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-neutral-600">
              Order Number (Optional)
            </label>
            <input
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="TC-2026-1001"
              className="mt-1 w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          {!user && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-neutral-600">
                Contact Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
            </div>
          )}
          <div>
            <label className="block text-[11px] font-bold uppercase text-neutral-600">
              Subject
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Summary of your request"
              className="mt-1 w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-neutral-600">
              Message
            </label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Include size, item SKU, or preferred resolution..."
              className="mt-1 w-full border border-neutral-300 bg-white p-3 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#0A0A0A] py-3.5 text-xs font-bold tracking-[0.16em] text-[#F5F0E6] uppercase"
          >
            {submitting ? "Submitting..." : "Create Ticket"}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center gap-2 border-b border-neutral-200 pb-3">
            <MessageSquare className="h-4 w-4" />
            <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
              Your Support Threads ({tickets.length})
            </h2>
          </div>

          {!user ? (
            <p className="text-xs text-neutral-500">
              Sign in to track full ticket history and reply threads here, or check your confirmation email.
            </p>
          ) : tickets.length === 0 ? (
            <p className="text-xs text-neutral-500">
              No active support tickets found on your account.
            </p>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className="border border-neutral-200 bg-white p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                  <div>
                    <span className="font-mono text-xs font-bold">{t.ticketNumber}</span>
                    <span className="ml-2 text-[10px] font-bold uppercase text-neutral-500">
                      {t.category}
                    </span>
                    <h3 className="text-sm font-bold">{t.subject}</h3>
                  </div>
                  <span
                    className={`px-2.5 py-1 text-[10px] font-bold uppercase ${
                      t.status === "RESOLVED"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-[#F5F0E6] text-[#0A0A0A]"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>

                <div className="space-y-2">
                  {t.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 text-xs ${
                        m.senderRole === "ADMIN"
                          ? "bg-[#0A0A0A] text-[#F5F0E6]"
                          : "bg-[#F7F7F5] text-[#0A0A0A]"
                      }`}
                    >
                      <span className="block text-[10px] font-bold uppercase opacity-70">
                        {m.senderRole === "ADMIN" ? "Thrift Culture Concierge" : "You"} &bull;{" "}
                        {new Date(m.createdAt).toLocaleString("en-IN")}
                      </span>
                      <p className="mt-1">{m.body}</p>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 pt-2">
                  <input
                    type="text"
                    value={replyText[t.id] || ""}
                    onChange={(e) =>
                      setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                    placeholder="Add a follow-up note..."
                    className="flex-1 border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
                  />
                  <button
                    type="button"
                    onClick={() => handleReply(t.id)}
                    className="inline-flex items-center gap-1 bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-[#F5F0E6] uppercase"
                  >
                    <Send className="h-3.5 w-3.5" /> Reply
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function SupportPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs">Loading support center...</div>}>
      <SupportInner />
    </Suspense>
  );
}
