import { Title } from "@/components/ui/page";
import { SettingsRow } from "@/components/ui/settings-row";
import { NavIntercept, PageTransition } from "../_components/transitions";
import { serverDelay } from "../_lib/server-delay";

/** S1 (fake): links to the three optimistic screens. */
export default async function ProtoMePage() {
  await serverDelay();
  return (
    <PageTransition>
      <Title>Hi Sei</Title>
      <p className="m-0 text-small">
        Edits here are optimistic: they show at once and roll back with a toast
        if the save fails (turn on “Force next save to fail”).
      </p>
      <NavIntercept className="flex flex-col line-t">
        <SettingsRow
          href="/proto/me/services"
          title="My services"
          sub="O1 · show / hide"
        />
        <SettingsRow
          href="/proto/me/time-off"
          title="Time off"
          sub="O2 · add / remove"
        />
        <SettingsRow
          href="/proto/me/hours"
          title="Working hours"
          sub="O3 · Save"
        />
      </NavIntercept>
    </PageTransition>
  );
}
