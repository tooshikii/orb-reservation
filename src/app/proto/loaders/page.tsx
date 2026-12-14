"use client";

import Link from "next/link";
import { useState } from "react";
import { PrimaryButton } from "@/components/ui/button";
import { Page, Title } from "@/components/ui/page";
import { OrbLoader } from "../_components/orb-loader";

const VARIANTS = [
  { v: "A", what: "Spec: 3 globes, spinning meridians" },
  { v: "B", what: "Same mark, globes fill with accent in turn" },
  { v: "C", what: "One spinning globe at page size" },
  { v: "D", what: "Lines draw on into the mark, hold, draw off" },
  { v: "E", what: "Orb+ logotype: outlines draw on, then fill" },
  { v: "F", what: "Orb+ logotype: letters hop" },
  { v: "G", what: "Orb+ logotype: letters rise in, hold, fade" },
] as const;

/** All loaders at page and inline sizes, on paper, accent and the ink button. */
export default function LoadersPage() {
  const [run, setRun] = useState(0);
  return (
    <Page accent="ice">
      <header className="flex min-h-tap items-center line-b">
        <Link href="/proto" className="label">
          ← Prototype
        </Link>
      </header>
      <Title>Loaders</Title>
      <p className="m-0 text-small">
        Each one waits 300 ms, then fades in; the slow line shows after 8 s.
        Replay to watch the timing again.
      </p>
      <button
        type="button"
        onClick={() => setRun((r) => r + 1)}
        className="tap min-h-field self-start rounded-pill line px-5 hover:bg-surface"
      >
        Replay timing
      </button>
      <div key={run} className="flex flex-col gap-8">
        {VARIANTS.map(({ v, what }) => (
          <section key={v} className="flex flex-col gap-3 line-t pt-3">
            <h2 className="m-0 font-display text-display-s">
              {v} <span className="font-body text-small">{what}</span>
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex min-h-[150px] items-center justify-center rounded-card line">
                <OrbLoader size="page" variant={v} />
              </div>
              <div className="flex min-h-[150px] items-center justify-center rounded-card line bg-accent">
                <OrbLoader size="page" variant={v} />
              </div>
              <div className="flex min-h-field items-center justify-center rounded-pill line">
                <OrbLoader
                  size="inline"
                  variant={v}
                  label="Finding free times"
                />
              </div>
              <div className="flex min-h-field items-center justify-center rounded-pill line bg-accent">
                <OrbLoader size="inline" variant={v} label="On accent" />
              </div>
            </div>
            <span className="proto-pending">
              <PrimaryButton
                type="button"
                disabled
                arrow={<OrbLoader size="inline" variant={v} hideLabel />}
              >
                Booking…
              </PrimaryButton>
            </span>
          </section>
        ))}
      </div>
    </Page>
  );
}
