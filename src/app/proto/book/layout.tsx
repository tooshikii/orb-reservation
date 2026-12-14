import { Page } from "@/components/ui/page";
import { ProtoHeader } from "../_components/proto-header";
import { STYLIST } from "../_lib/fake-data";

/** Header stays in the layout so it never moves (T1). */
export default function BookLayout({ children }: LayoutProps<"/proto/book">) {
  return (
    <Page accent={STYLIST.accent}>
      <ProtoHeader />
      {children}
    </Page>
  );
}
