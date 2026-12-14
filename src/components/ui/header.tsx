import Image from "next/image";
import Link from "next/link";
import { t } from "@/messages/en";
import { BACK } from "./page-transition";

/** Page header (never moves in page transitions): logo (or back arrow) left, step or section label right, 1.5px rule below. */
export function Header({
  right,
  back,
  rule = true,
}: {
  right: string;
  back?: string;
  rule?: boolean;
}) {
  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className={`flex min-h-tap items-center justify-between ${rule ? "line-b" : ""}`}
    >
      {back ? (
        <Link
          href={back}
          transitionTypes={BACK}
          aria-label={t.common.back}
          className="flex size-tap items-center text-xl no-underline"
        >
          ←
        </Link>
      ) : (
        <Link href="/" aria-label={t.salon.homeLabel}>
          <Image
            src="/orb-globes.png"
            alt={t.salon.logoAlt}
            width={86}
            height={32}
            className="h-8 w-[86px] object-contain"
            priority
          />
        </Link>
      )}
      <span className="label">{right}</span>
    </header>
  );
}
