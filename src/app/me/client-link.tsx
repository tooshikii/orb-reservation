"use client";

import { useState } from "react";
import { CopyLink } from "@/components/ui/copy-link";
import { t } from "@/messages/en";

/** "Make a link for one client": handle → `/{slug}?ig={handle}`. */
export function ClientLink({ base }: { base: string }) {
  const [handle, setHandle] = useState("");
  const clean = handle.trim().replace(/^@+/, "").toLowerCase();
  const valid = /^[a-z0-9._]{1,30}$/.test(clean);
  return (
    <details>
      <summary className="tap flex min-h-tap cursor-pointer list-none items-center text-small underline hover:text-muted">
        {t.me.oneClient}
      </summary>
      <div className="flex flex-col gap-2">
        <label htmlFor="one-client" className="label">
          {t.me.oneClientHandle}
        </label>
        <input
          id="one-client"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder="@"
          autoCapitalize="none"
          autoComplete="off"
          className="min-h-field rounded-pill line bg-surface px-[18px] text-[18px]"
        />
        {valid && <CopyLink url={`${base}?ig=${encodeURIComponent(clean)}`} />}
        <p className="m-0 text-label text-muted">{t.me.oneClientHint}</p>
      </div>
    </details>
  );
}
