import { Page } from "@/components/ui/page";
import { ProtoHeader } from "../_components/proto-header";
import { RollbackToast } from "../_components/rollback-toast";
import { STYLIST } from "../_lib/fake-data";

/** Stylist screens: header + rollback toast live in the layout. */
export default function MeLayout({ children }: LayoutProps<"/proto/me">) {
  return (
    <Page accent={STYLIST.accent}>
      <ProtoHeader />
      {children}
      <RollbackToast />
    </Page>
  );
}
