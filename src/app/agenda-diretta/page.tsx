import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { directAccount } from "@/auth/direct";
import { directMode } from "@/auth/mode";
import { AssistantPanel } from "@/assistant/panel";
import { Brand } from "@/components/brand";

export const metadata: Metadata = {
	title: "Assistente | Agenda AI",
	robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function DirectAgendaPage() {
	if (!directMode()) redirect("/agenda/assistente");
	if (!(await directAccount())) redirect("/accedi");
	return (
		<div className="wrap">
			<header className="site-header">
				<Brand />
				<form action="/auth/logout" method="post">
					<button type="submit" className="button subtle small-button">
						Esci
					</button>
				</form>
			</header>
			<main className="app-content">
				<div className="screen-heading">
					<div>
						<h1>Assistente</h1>
						<p className="screen-intro">
							Scegli il calendario, poi parla o scrivi.
						</p>
					</div>
				</div>
				<AssistantPanel enabled speech direct />
			</main>
		</div>
	);
}
