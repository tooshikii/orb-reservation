"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, Suspense } from "react";

const LABELS: [RegExp, string][] = [
  [/^\/proto\/book$/, "Berlin"],
  [/^\/proto\/book\/booked/, "You're booked"],
  [/^\/proto\/book\/[^/]+\/details/, "2 / 2"],
  [/^\/proto\/book\/[^/]+$/, "1 / 2"],
  [/^\/proto\/me$/, "Sei"],
  [/^\/proto\/me\/services/, "My services"],
  [/^\/proto\/me\/time-off/, "Time off"],
  [/^\/proto\/me\/hours/, "Working hours"],
];

/** Mirrors ui/header, but stays put during transitions (site-header) and its back link slides back. */
export function ProtoHeader() {
  // usePathname is request data in dynamic routes: stream it, logo-only shell first.
  return (
    <Suspense fallback={<Shell />}>
      <WithPath />
    </Suspense>
  );
}

const Logo = () => (
  <Link href="/proto" aria-label="Prototype index">
    <Image
      src="/orb-globes.png"
      alt="Orb+"
      width={86}
      height={32}
      className="h-8 w-[86px] object-contain"
      priority
    />
  </Link>
);

function Shell({ children }: { children?: ReactNode }) {
  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className="flex min-h-tap items-center justify-between line-b bg-paper"
    >
      {children ?? <Logo />}
    </header>
  );
}

function WithPath() {
  const path = usePathname();
  const right = LABELS.find(([re]) => re.test(path))?.[1] ?? "";
  const depth = path.split("/").length;
  const back =
    depth > 3 && !path.startsWith("/proto/book/booked")
      ? path.slice(0, path.lastIndexOf("/"))
      : undefined;
  return (
    <Shell>
      {back ? (
        <Link
          href={back}
          transitionTypes={["nav-back"]}
          aria-label="Back"
          className="flex size-tap items-center text-xl no-underline"
        >
          ←
        </Link>
      ) : (
        <Logo />
      )}
      <span className="label">{right}</span>
    </Shell>
  );
}
