import { PageTransition } from "../../_components/transitions";
import { serverDelay } from "../../_lib/server-delay";
import { TimeOffList } from "./time-off-list";

/** S5 time off (fake): add / remove are optimistic (O2). */
export default async function ProtoTimeOffPage() {
  await serverDelay();
  return (
    <PageTransition>
      <TimeOffList />
    </PageTransition>
  );
}
