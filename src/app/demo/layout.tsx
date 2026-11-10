import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DemoShell } from "@/demo/shell";

export const metadata: Metadata = {
	title: { default: "Demo | Agenda AI", template: "%s | Agenda AI" },
	robots: { index: false, follow: false },
};

export default function DemoLayout({ children }: { children: ReactNode }) {
	return <DemoShell>{children}</DemoShell>;
}
