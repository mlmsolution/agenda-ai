"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { Icon, type IconName } from "@/components/icon";
import { ThemeToggle } from "@/components/preferences-theme";
import { DemoProvider, useDemo } from "./store";

const tabs: { path: string; label: string; icon: IconName }[] = [
	{ path: "/demo", label: "Riepilogo", icon: "home" },
	{ path: "/demo/calendario", label: "Calendario", icon: "calendar" },
	{ path: "/demo/assistente", label: "Assistente", icon: "mic" },
	{ path: "/demo/impostazioni", label: "Impostazioni", icon: "settings" },
];

function DemoNavigation() {
	const pathname = usePathname();
	const { profile } = useDemo();
	const items =
		profile.role === "ADMIN"
			? [
					...tabs,
					{
						path: "/demo/amministrazione",
						label: "Amministrazione",
						icon: "chart" as const,
					},
				]
			: tabs;

	return (
		<nav className="app-nav" aria-label="Navigazione demo">
			{items.map(({ path, label, icon }) => (
				<Link
					className={path.endsWith("amministrazione") ? "admin-nav" : undefined}
					key={path}
					href={path}
					aria-current={pathname === path ? "page" : undefined}
				>
					<Icon name={icon} size={19} />
					<span>{label}</span>
				</Link>
			))}
		</nav>
	);
}

function Workspace({ children }: { children: ReactNode }) {
	const { profile, members, setProfile } = useDemo();

	return (
		<div className="app-frame">
			<aside className="app-rail">
				<div className="rail-brand">
					<Brand />
					<p>AGENDA PERSONALE</p>
				</div>
				<DemoNavigation />
				<div className="rail-footer">
					<span className="status-dot" /> Ambiente dimostrativo
				</div>
			</aside>
			<div className="app-body">
				<header className="app-topbar">
					<div className="mobile-brand">
						<Brand />
					</div>
					<span className="workspace-label">Spazio personale</span>
					<div className="app-top-actions">
						<span className="badge demo-badge">
							<span className="status-dot" /> DEMO
						</span>
						<ThemeToggle />
						<label className="profile-picker">
							<span className="avatar" aria-hidden="true">
								{profile.initials}
							</span>
							<select
								aria-label="Profilo dimostrativo"
								value={profile.id}
								onChange={(event) => setProfile(event.target.value)}
							>
								{members
									.filter((member) => member.active)
									.map((member) => (
										<option key={member.id} value={member.id}>
											{member.name} ·{" "}
											{member.role === "ADMIN" ? "Admin" : "Utente"}
										</option>
									))}
							</select>
						</label>
					</div>
				</header>
				<main className="app-content" id="contenuto">
					<div className="demo-notice">
						<Icon name="shield" size={17} />
						<p>
							<strong>Dati dimostrativi.</strong> Appuntamenti, profili e azioni
							di esempio restano in questa scheda.
						</p>
					</div>
					<div key={profile.id}>{children}</div>
				</main>
			</div>
		</div>
	);
}

export function DemoShell({ children }: { children: ReactNode }) {
	return (
		<DemoProvider>
			<Workspace>{children}</Workspace>
		</DemoProvider>
	);
}
