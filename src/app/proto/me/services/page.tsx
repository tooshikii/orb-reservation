import { PageTransition } from "../../_components/transitions";
import { serverDelay } from "../../_lib/server-delay";
import { ServiceList } from "./service-list";

/** S2 my services (fake): show/hide is optimistic (O1). */
export default async function ProtoServicesPage() {
  await serverDelay();
  return (
    <PageTransition>
      <ServiceList />
    </PageTransition>
  );
}
