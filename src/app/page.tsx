import type { Metadata } from "next";
import { t } from "@/messages/en";
import { TeaserLogo } from "./_components/teaser-logo";

export const metadata: Metadata = {
  title: t.teaser.title,
  description: t.teaser.lines[0],
};

/** Teaser home: hopping logotype, headline, cheeky subline, Instagram DM link. */
export default function Home() {
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr_auto] bg-paper p-page text-ink">
      <header className="flex justify-between gap-3 text-label text-muted">
        <span>{t.teaser.studio}</span>
        <span>{t.teaser.city}</span>
      </header>
      <section className="flex flex-col items-center justify-center gap-5 py-6 text-center">
        <TeaserLogo>
          <h1 className="m-0 max-w-[14ch] font-display font-extrabold text-[clamp(26px,5vw,44px)] leading-[1.05]">
            {t.teaser.headline}
          </h1>
        </TeaserLogo>
        <a
          href={t.teaser.instagramUrl}
          className="tap inline-flex min-h-button items-center justify-center rounded-pill bg-ink px-7 font-bold text-paper no-underline hover:bg-muted"
        >
          {t.teaser.cta}
        </a>
      </section>
      <footer className="flex justify-between gap-3 text-label text-muted">
        <span>{t.teaser.hours}</span>
        <span>{t.teaser.handle}</span>
      </footer>
    </main>
  );
}
