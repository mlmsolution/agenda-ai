import type { Metadata, Viewport } from "next";
import { PwaSetup } from "@/components/pwa";
import "./globals.css";

export const metadata: Metadata = {
	title: "Agenda AI",
	description: "La tua agenda, organizzata con la voce.",
	applicationName: "Agenda AI",
	icons: {
		icon: "/icone/agenda.svg",
		apple: "/icone/apple.png",
	},
	appleWebApp: { capable: true, title: "Agenda AI", statusBarStyle: "default" },
};

export const viewport: Viewport = {
	themeColor: "#0a0b12",
	viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
	return (
		<html lang="it">
			<body>
				<PwaSetup />
				{children}
			</body>
		</html>
	);
}
