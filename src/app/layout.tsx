import type { Metadata } from "next";
import { JetBrains_Mono, Unbounded } from "next/font/google";
import "./globals.css";
import "./motion.css";

const unbounded = Unbounded({
  variable: "--font-unbounded",
  weight: "800",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  weight: ["400", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ORB+ · Hair salon in Berlin",
  description: "Book a stylist at ORB+, Berlin.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${unbounded.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
