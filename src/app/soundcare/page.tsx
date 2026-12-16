import type { Metadata } from "next";
import Workspace from "./workspace";

export const metadata: Metadata = {
  title: "SoundCare | Operations workspace",
  description: "Local operations, approvals, browser handoffs, memory, and community information.",
};

export default function SoundCarePage() {
  return <Workspace />;
}
