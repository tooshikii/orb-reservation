import type { Metadata } from "next";
import { Header } from "@/components/ui/header";
import { Page, Title } from "@/components/ui/page";
import { t } from "@/messages/en";

export const metadata: Metadata = { robots: { index: false } };

/** Shown (with 404) for an unknown `/b/{code}`. Same page for every miss. */
export default function LinkNotFound() {
  return (
    <Page>
      <Header right="" />
      <Title>{t.linkNotFound.title}</Title>
      <p className="m-0">{t.linkNotFound.body}</p>
    </Page>
  );
}
