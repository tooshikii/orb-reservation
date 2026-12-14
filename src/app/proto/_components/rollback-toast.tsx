"use client";

import {
  toasts,
  useBeforeUnloadWhilePending,
  useToast,
} from "../_lib/stylist-db";

/** Ink pill 20 px from bottom and sides, "!" + message + Try again + ✕. Stays until closed, retried or replaced. */
export function RollbackToast() {
  useBeforeUnloadWhilePending();
  const toast = useToast();
  if (!toast) return null;
  return (
    <div
      role="alert"
      className="proto-toast fixed inset-x-5 bottom-5 z-40 mx-auto flex max-w-[440px] items-start gap-3 rounded-card bg-ink px-5 py-3.5 text-paper"
    >
      <span aria-hidden="true">!</span>
      <span className="flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={() => {
          toasts.clear();
          toast.retry();
        }}
        className="min-h-tap underline underline-offset-4"
      >
        Try again
      </button>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => toasts.clear()}
        className="min-h-tap px-1"
      >
        ✕
      </button>
    </div>
  );
}

/** "Saving…" tag: 13 px uppercase pill, dashed muted outline. `delayed`: only after 1 s. */
export function SavingTag({ delayed = true }: { delayed?: boolean }) {
  return (
    <span
      className={`label shrink-0 rounded-pill line-dashed px-2 py-0.5 ${delayed ? "proto-after-1s" : ""}`}
    >
      Saving…
    </span>
  );
}
