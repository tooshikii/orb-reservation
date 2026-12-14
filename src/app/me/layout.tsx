import { PendingWrites } from "@/components/staff/pending-writes";

/** Stylist screens share one optimistic-write layer (queue, rollback toast, unload guard). */
export default function MeLayout({ children }: LayoutProps<"/me">) {
  return <PendingWrites>{children}</PendingWrites>;
}
