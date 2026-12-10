"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "tc_android_install_dismissed_at";

function isDismissedRecently(): boolean {
  try {
    const lastDismissed = Number(localStorage.getItem(DISMISS_KEY) || "0");
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    return Boolean(lastDismissed && Date.now() - lastDismissed <= fourteenDaysMs);
  } catch {
    return false;
  }
}

export function AndroidPwaBridge({ suppressBanner = false }: { suppressBanner?: boolean }) {
  const deferredRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installing, setInstalling] = useState(false);

  async function triggerInstallPrompt() {
    const promptEvent = deferredRef.current;
    if (!promptEvent) return;
    setInstalling(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        deferredRef.current = null;
        setCanInstall(false);
        setDismissed(true);
      }
    } finally {
      setInstalling(false);
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (isStandalone) return;

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredRef.current = e as BeforeInstallPromptEvent;
      if (isDismissedRecently()) {
        setDismissed(true);
      }
      setCanInstall(true);
      window.dispatchEvent(new CustomEvent("tc:pwa-install-available"));
    };

    const onAppInstalled = () => {
      deferredRef.current = null;
      setCanInstall(false);
      setDismissed(true);
    };

    const onManualTrigger = () => {
      void triggerInstallPrompt();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    window.addEventListener("tc:trigger-pwa-install", onManualTrigger);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      window.removeEventListener("tc:trigger-pwa-install", onManualTrigger);
    };
  }, []);

  function handleDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  }

  if (!canInstall || dismissed || suppressBanner) return null;

  return (
    <div
      role="region"
      aria-label="Install Thrift Culture Android App"
      className="fixed bottom-[74px] left-3 right-3 z-40 mx-auto max-w-md border border-[#F5F0E6]/25 bg-[#0A0A0A] p-3 text-[#F5F0E6] shadow-2xl md:bottom-4 md:left-auto md:right-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icons/icon-192.png"
            alt="Thrift Culture App Icon"
            className="h-10 w-10 shrink-0 border border-neutral-700 object-cover"
          />
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-bold tracking-wider uppercase truncate">
              <Smartphone className="h-3 w-3 text-[#E50010]" /> Install TC Android App
            </p>
            <p className="text-[10px] text-neutral-400 truncate">
              Fast camera search, AI stylist &amp; one-tap bag checkout
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={installing}
            onClick={() => void triggerInstallPrompt()}
            className="inline-flex min-h-[38px] items-center gap-1 bg-[#F5F0E6] px-3 py-1.5 text-[11px] font-bold text-[#0A0A0A] uppercase hover:bg-white"
          >
            <Download className="h-3.5 w-3.5" />
            {installing ? "..." : "Install"}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="p-2 text-neutral-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
