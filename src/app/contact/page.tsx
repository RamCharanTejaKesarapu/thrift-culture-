"use client";

import React, { useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { useStore } from "@/context/StoreContext";

export default function ContactPage() {
  const { showToast } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, orderNumber, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not send message", "error");
        return;
      }
      setSubmitted(true);
      showToast(data.message, "success");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold tracking-[0.1em] uppercase">
        Customer Care & Studio Contact
      </h1>
      <p className="mt-2 text-xs text-neutral-600">
        Questions about sizing, orders, returns, or wholesale? Reach our Mumbai support team.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-10 md:grid-cols-12">
        <div className="md:col-span-5 space-y-6 bg-[#0A0A0A] p-8 text-[#F5F0E6]">
          <h2 className="text-sm font-bold tracking-[0.16em] uppercase">
            Thrift Culture India
          </h2>
          <div className="space-y-4 text-xs text-neutral-300">
            <p className="flex items-start gap-3">
              <Mail className="h-4 w-4 shrink-0 text-[#F5F0E6]" />
              <span>support@thriftculture.in</span>
            </p>
            <p className="flex items-start gap-3">
              <Phone className="h-4 w-4 shrink-0 text-[#F5F0E6]" />
              <span>+91 22 4890 1122 (Mon–Sat, 10am–7pm IST)</span>
            </p>
            <p className="flex items-start gap-3">
              <MapPin className="h-4 w-4 shrink-0 text-[#F5F0E6]" />
              <span>Studio 14, Kala Ghoda Design District, Fort, Mumbai 400001</span>
            </p>
          </div>
        </div>

        <div className="md:col-span-7 border border-neutral-200 p-8">
          {submitted ? (
            <div className="py-10 text-center">
              <h3 className="text-base font-bold uppercase">Message Received</h3>
              <p className="mt-2 text-xs text-neutral-600">
                Our team will reply to <strong>{email}</strong> within 24 business hours.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name *"
                  className="border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject *"
                  className="border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
                <input
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="Order Number (optional)"
                  className="border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
              </div>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can we help you? *"
                className="w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
              />
              <button
                type="submit"
                disabled={sending}
                className="bg-[#0A0A0A] px-7 py-3 text-xs font-bold tracking-[0.16em] text-[#F5F0E6] uppercase"
              >
                {sending ? "Sending..." : "Send Message"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
