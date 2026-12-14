import { PageTransition } from "../../_components/transitions";
import { serverDelay } from "../../_lib/server-delay";
import { HoursForm } from "./hours-form";

/** S4 working hours (fake): Save is optimistic (O3). */
export default async function ProtoHoursPage() {
  await serverDelay();
  return (
    <PageTransition>
      <HoursForm />
    </PageTransition>
  );
}
