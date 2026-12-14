import { notFound } from "next/navigation";
import { ControlPanel } from "./_components/control-panel";
import "./proto.css";

/** Dev-only playground. Needs NEXT_PUBLIC_PROTO=1; never on Vercel. */
const enabled = process.env.NEXT_PUBLIC_PROTO === "1" && !process.env.VERCEL;

export const metadata = { robots: { index: false, follow: false } };

export default function ProtoLayout({ children }: LayoutProps<"/proto">) {
  if (!enabled) notFound();
  return (
    <>
      {children}
      <ControlPanel />
    </>
  );
}
