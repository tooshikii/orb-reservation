import { PendingWrites } from "@/components/staff/pending-writes";

/** Admin screens: own optimistic-write layer (approval switch, closed days). */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <PendingWrites>{children}</PendingWrites>;
}
