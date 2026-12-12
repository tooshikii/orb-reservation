"use client";

import { useEffect, useState } from "react";
import { t } from "@/messages/en";

/** Ink pill 20px from the top, role=alert, stays until dismissed or 6 s. No animation. */
export function Toast({ message }: { message: string }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setOpen(false), 6000);
    return () => clearTimeout(id);
  }, []);
  if (!open) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-page top-5 z-10 mx-auto flex max-w-[440px] items-center justify-between gap-3 rounded-pill bg-ink px-5 py-3 text-paper"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label={t.common.dismiss}
        className="min-h-tap px-2"
      >
        ×
      </button>
    </div>
  );
}
