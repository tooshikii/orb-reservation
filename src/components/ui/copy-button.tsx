"use client";

import { useState } from "react";
import { t } from "@/messages/en";

/** 52px secondary pill that copies `text`. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="tap min-h-field rounded-pill line px-4 hover:bg-surface"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }}
    >
      <span aria-live="polite">{copied ? t.common.copied : label}</span>
    </button>
  );
}
