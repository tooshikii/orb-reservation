/**
 * C5 email shell (mockup `C5-email`): wall background, paper card, logo, footer.
 * Every style value is a token. Only the card width and logo size are not (layout, not style).
 */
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

export const colors = tokens.color;
const px = (n: number) => `${n}px`;
const fs = tokens.fontSize;
const lh = tokens.lineHeight;

/** A spacing token in px. Throws on a value off the scale. */
export function sp(n: number) {
  if (!tokens.space.includes(n)) throw new Error(`${n} is not a space token`);
  return px(n);
}

/** Email width cap; the mockup is a 390 px phone. */
const MAX_WIDTH = 480;
const border = `${tokens.border.width} solid ${colors.ink}`;

export const text: CSSProperties = {
  margin: 0,
  fontSize: px(fs.small),
  lineHeight: lh.body,
};

const pill: CSSProperties = {
  display: "block",
  boxSizing: "border-box",
  width: "100%",
  // 12 + 24 line + 12 + borders ≈ size.field (52).
  padding: `${sp(12)} ${sp(20)}`,
  borderRadius: tokens.radius.pill,
  lineHeight: lh.body,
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
        background: colors.ink,
        color: colors.paper,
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
    <Button href={href} style={{ ...pill, color: colors.ink, border }}>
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
        borderRadius: tokens.radius.card,
        padding: sp(16),
        fontSize: px(fs.body),
        lineHeight: lh.body,
        color: colors.ink,
      }}
    >
      {children}
    </div>
  );
}

const gap = (n: number): CSSProperties => ({ margin: `0 0 ${sp(n)}` });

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
          padding: `${sp(16)} ${sp(12)}`,
          background: colors.wall,
          color: colors.ink,
          fontFamily: tokens.font.body,
        }}
      >
        <Container
          style={{
            maxWidth: px(MAX_WIDTH),
            background: colors.paper,
            borderRadius: tokens.radius.email,
            padding: `${sp(24)} ${sp(20)}`,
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
              fontSize: px(fs["display-l"]),
              lineHeight: lh.display,
            }}
          >
            {headline}
          </Heading>
          {children}
          <Text
            style={{
              ...text,
              marginTop: sp(16),
              paddingTop: sp(12),
              borderTop: border,
              fontSize: px(fs.label),
              color: colors.muted,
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
    <Link
      href={href}
      style={{ color: colors.muted, textDecoration: "underline" }}
    >
      {children}
    </Link>
  );
}

/** Vertical space between blocks. */
export const Space = ({ h = 16 }: { h?: number }) => (
  <div style={{ height: sp(h), lineHeight: sp(h), fontSize: 0 }}>&nbsp;</div>
);
