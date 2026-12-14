import { t } from "@/messages/en";

/** "Saving…" pill: 13 px uppercase, dashed muted outline. `delayed`: only after 1 s. */
export function SavingTag({ delayed = true }: { delayed?: boolean }) {
  return (
    <span
      className={`label shrink-0 rounded-pill line-dashed px-2 py-0.5 ${delayed ? "after-1s" : ""}`}
    >
      {t.optimistic.saving}
    </span>
  );
}
