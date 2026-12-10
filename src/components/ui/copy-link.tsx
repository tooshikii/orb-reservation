"use client";

import { useState } from "react";
import { t } from "@/messages/en";

/** White pill with the link (ellipsis) + secondary Copy button. */
export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <span className="min-w-0 flex-1 truncate rounded-pill line bg-surface px-3.5 text-small leading-[41px]">
        {url}
      </span>
      <button
        type="button"
        className="tap min-h-tap rounded-pill line px-[18px] hover:bg-surface"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
        }}
      >
        {copied ? t.common.copied : t.common.copy}
      </button>
    </div>
  );
}
