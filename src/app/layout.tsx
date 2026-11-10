import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agenda AI",
  description: "La tua agenda, organizzata con la voce.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
