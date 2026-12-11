/** C5 email shell (mockup `C5-email`): wall background, paper card, logo, footer. Styles from tokens. */
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Text,
} from "@react-email/components";
import type { CSSProperties, ReactNode } from "react";
import tokens from "../../design/tokens/tokens.json";

export const c = tokens.color;
const px = (n: number) => `${n}px`;
const fs = tokens.fontSize;
const border = `${tokens.border.width} solid ${c.ink}`;

export const text: CSSProperties = {
  margin: 0,
  fontSize: px(fs.small),
  lineHeight: tokens.lineHeight.body,
};

const pill: CSSProperties = {
  display: "block",
  boxSizing: "border-box",
  width: "100%",
  padding: "15px 20px",
  borderRadius: px(26),
  textAlign: "center",
  fontSize: px(fs.body),
  textDecoration: "none",
};

/** Ink-filled pill (primary). */
export function PrimaryButton({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Button
      href={href}
      style={{
        ...pill,
        background: c.ink,
        color: c.paper,
        fontWeight: 700,
        border,
      }}
    >
      {children}
    </Button>
  );
}

/** Outlined pill (secondary). */
export function SecondaryButton({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Button href={href} style={{ ...pill, color: c.ink, border }}>
      {children}
    </Button>
  );
}

/** Accent card: fill behind ink text, ink outline. */
export function AccentCard({
  accent,
  children,
}: {
  accent: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        background: accent,
        border,
        borderRadius: px(20),
        padding: px(16),
        fontSize: px(fs.body),
        lineHeight: 1.55,
        color: c.ink,
      }}
    >
      {children}
    </div>
  );
}

const gap = (n: number): CSSProperties => ({ margin: `0 0 ${px(n)}` });

export function Layout({
  preview,
  headline,
  appUrl,
  footer,
  children,
}: {
  preview: string;
  headline: string;
  appUrl: string;
  /** Muted line under the rule, e.g. why they get this + privacy link. */
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <Html lang="en">
      <Head>
        <link
          href="https://fonts.googleapis.com/css2?family=Unbounded:wght@800&family=JetBrains+Mono:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </Head>
      <Preview>{preview}</Preview>
      <Body
        style={{
          margin: 0,
          padding: "16px 12px",
          background: c.wall,
          color: c.ink,
          fontFamily: tokens.font.body,
        }}
      >
        <Container
          style={{
            maxWidth: px(480),
            background: c.paper,
            borderRadius: tokens.radius.email,
            padding: "24px 20px",
          }}
        >
          <Img
            src={`${appUrl}/orb-lockup.png`}
            alt="Orb+"
            width={120}
            height={58}
            style={{ ...gap(16), objectFit: "contain", objectPosition: "left" }}
          />
          <Heading
            as="h1"
            style={{
              ...gap(16),
              fontFamily: tokens.font.display,
              fontWeight: tokens.font.displayWeight,
              fontSize: px(26),
              lineHeight: 1.15,
            }}
          >
            {headline}
          </Heading>
          {children}
          <Text
            style={{
              ...text,
              marginTop: px(16),
              paddingTop: px(12),
              borderTop: border,
              fontSize: px(fs.label),
              color: c.muted,
            }}
          >
            {footer}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

/** Muted link for the footer. */
export function FooterLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} style={{ color: c.muted, textDecoration: "underline" }}>
      {children}
    </Link>
  );
}

/** Vertical space between blocks. */
export const Space = ({ h = 16 }: { h?: number }) => (
  <div style={{ height: px(h), lineHeight: px(h), fontSize: 0 }}>&nbsp;</div>
);
