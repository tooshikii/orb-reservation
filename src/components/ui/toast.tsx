"use client";

import { useState } from "react";
import { t } from "@/messages/en";

/**
 * Bottom ink pill: "!", message, optional Try again, ✕. Stays until closed.
 * Pass `onClose` to own it (rollback toast); otherwise it closes itself.
 */
export function Toast({
  message,
  onRetry,
  onClose,
}: {
  message: string;
  onRetry?: () => void;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(true);
  if (!onClose && !open) return null;
  const close = onClose ?? (() => setOpen(false));
  return (
    <div
      role="alert"
      data-toast
      className="fixed inset-x-page bottom-5 z-40 mx-auto flex max-w-[440px] items-start gap-3 rounded-card bg-ink px-5 py-3.5 text-paper"
    >
      <span aria-hidden="true">!</span>
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-tap underline underline-offset-4"
        >
          {t.common.tryAgain}
        </button>
      )}
      <button
        type="button"
        onClick={close}
        aria-label={t.common.dismiss}
        className="min-h-tap px-1"
      >
        ✕
      </button>
    </div>
  );
}
