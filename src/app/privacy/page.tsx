import { Header } from "@/components/ui/header";
import { Page, Title } from "@/components/ui/page";
import { t } from "@/messages/en";

/** Placeholder privacy notice. OPEN OQ-11: final text and retention period. */
export default function PrivacyPage() {
  return (
    <Page>
      <Header right={t.common.privacy} />
      <Title>{t.privacy.title}</Title>
      <p className="m-0">{t.privacy.placeholder}</p>
      {t.privacy.body.map((line) => (
        <p key={line} className="m-0">
          {line}
        </p>
      ))}
    </Page>
  );
}
