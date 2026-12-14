import Link from "next/link";
import { assistantEnabled } from "@/assistant/openai";
import { AssistantPanel } from "@/assistant/panel";
import { requireAccount } from "@/auth/server";

export default async function AssistantPage() {
	const { client, profile } = await requireAccount();
	const [preferences, usage] = await Promise.all([
		client
			.from("preferences")
			.select("spoken_confirmation")
			.eq("user_id", profile.id)
			.single<{ spoken_confirmation: boolean }>(),
		client.rpc("agenda_assistant_usage").maybeSingle<{
			commands: number;
			monthly_limit: number;
			estimated_micro_usd: number;
		}>(),
	]);
	return (
		<>
			<div className="screen-heading">
				<div>
					<h1>Assistente</h1>
					<p className="screen-intro">
						Parla o scrivi in italiano. Conferma ogni modifica prima di
						applicarla.
					</p>
					{usage.data && (
						<p className="muted">
							{usage.data.commands} / {usage.data.monthly_limit} comandi questo
							mese ·{" "}
							{new Intl.NumberFormat("it-IT", {
								style: "currency",
								currency: "USD",
								maximumFractionDigits: 4,
							}).format(usage.data.estimated_micro_usd / 1_000_000)}{" "}
							stimati
						</p>
					)}
					<Link className="text-link" href="/agenda/impostazioni">
						Impostazioni della risposta vocale
					</Link>
				</div>
			</div>
			<AssistantPanel
				enabled={assistantEnabled()}
				speech={preferences.data?.spoken_confirmation ?? false}
			/>
		</>
	);
}
