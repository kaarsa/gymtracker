import type { Metadata } from "next";
import { ToolsView } from "@/components/views/tools-view";

export const metadata: Metadata = { title: "Calculators" };

export default function Page() {
  return <ToolsView />;
}
