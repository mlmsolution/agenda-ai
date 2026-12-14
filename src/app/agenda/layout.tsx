import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireAccount } from "@/auth/server";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/preferences-theme";
import { Icon } from "@/components/icon";

export const metadata: Metadata = {
	title: { default: "La tua agenda | Agenda AI", template: "%s | Agenda AI" },
	robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function PrivateLayout({
	children,
}: {
	children: ReactNode;
}) {
	const { profile } = await requireAccount();
	return (
		<div className="app-frame">
			<aside className="app-rail">
				<div className="rail-brand">
					<Brand />
					<p>AGENDA PERSONALE</p>
				</div>
				<nav className="app-nav" aria-label="Navigazione personale">
					<Link href="/agenda">
						<Icon name="home" />
						Riepilogo
					</Link>
					<Link href="/agenda/calendario">
						<Icon name="calendar" />
						Calendario
					</Link>
					<Link href="/agenda/assistente">
						<Icon name="mic" />
						Assistente
					</Link>
					<Link href="/agenda/impostazioni">
						<Icon name="settings" />
						Impostazioni
					</Link>
					{profile.role === "ADMIN" && (
						<Link href="/agenda/amministrazione">
							<Icon name="chart" />
							Amministrazione
						</Link>
					)}
				</nav>
				<div className="rail-footer">
					<span className="status-dot" />
					Beta privata
				</div>
			</aside>
			<div className="app-body">
				<header className="app-topbar">
					<span className="workspace-label">{profile.display_name}</span>
					<div className="mobile-brand">
						<Brand />
					</div>
					<div className="app-top-actions">
						<ThemeToggle />
						<form action="/auth/logout" method="post">
							<button type="submit" className="button subtle small-button">
								Esci
							</button>
						</form>
					</div>
				</header>
				<main className="app-content">{children}</main>
			</div>
		</div>
	);
}
