"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ComponentProps,
  createContext,
  type MouseEvent,
  type ReactNode,
  use,
  useOptimistic,
  useTransition,
} from "react";
import { OrbLoader } from "./orb-loader";

type Nav = {
  /** Where the pending navigation goes, until it lands. */
  target: string | null;
  pending: boolean;
  go: (href: string) => void;
};

const NavCtx = createContext<Nav | null>(null);

/**
 * L2: in-page navigation (day, month, "Next free") that keeps the old content on screen.
 * The router drops older navigations, so the last tap wins.
 */
export function NavPending({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [target, setTarget] = useOptimistic<string | null>(null);
  const go = (href: string) =>
    start(() => {
      setTarget(href);
      router.push(href, { scroll: false });
    });
  return <NavCtx value={{ target, pending, go }}>{children}</NavCtx>;
}

/** Pending target inside `NavPending`, else null. */
export function useNavTarget(): string | null {
  return use(NavCtx)?.target ?? null;
}

const plainClick = (e: MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/** A `<Link>` that goes through `NavPending` when inside one. */
export function PendingLink({
  href,
  onClick,
  ...props
}: ComponentProps<typeof Link> & { href: string }) {
  const nav = use(NavCtx);
  return (
    <Link
      href={href}
      scroll={false}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (!nav || e.defaultPrevented || !plainClick(e)) return;
        e.preventDefault();
        nav.go(href);
      }}
    />
  );
}

/** Content that dims while a `NavPending` navigation runs; inline loader above it after 300 ms. */
export function PendingRegion({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const pending = use(NavCtx)?.pending ?? false;
  return (
    <div className="flex flex-1 flex-col gap-2.5">
      {pending && <OrbLoader size="inline" label={label} />}
      <div
        aria-busy={pending || undefined}
        className={`flex flex-1 flex-col gap-4 ${pending ? "pointer-events-none opacity-40" : ""}`}
      >
        {children}
      </div>
    </div>
  );
}
