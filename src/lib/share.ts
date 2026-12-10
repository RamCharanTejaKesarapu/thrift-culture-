"use client";

/**
 * Triggers the native Android / mobile OS Share Sheet via Web Share API
 * when supported, falling back cleanly to clipboard copy on desktop.
 */
export async function shareOrCopy(params: {
  title: string;
  text: string;
  url: string;
}): Promise<"shared" | "copied" | "cancelled"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
      });
      return "shared";
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        return "cancelled";
      }
      // Fall through to clipboard fallback if share fails for non-abort reasons
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(params.url);
    return "copied";
  }

  return "cancelled";
}
