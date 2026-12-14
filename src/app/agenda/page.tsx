import Link from "next/link";
import { requireAccount } from "@/auth/server";
import { CalendarPanel } from "@/calendar/panel";

export default async function PersonalDashboard() {
	const { profile, client } = await requireAccount();
	const quota = await client
		.from("quotas")
		.select("monthly_commands")
		.eq("user_id", profile.id)
		.single<{ monthly_commands: number }>();
	if (quota.error) throw new Error("Impossibile caricare la quota personale.");

	return (
		<>
			<div className="screen-heading">
				<div>
					<p className="eyebrow">IL TUO SPAZIO</p>
					<h1>Ciao, {profile.display_name}.</h1>
					<p className="screen-intro">
						Il tuo account è attivo nella beta privata.
					</p>
				</div>
			</div>
			<div className="overview-grid">
				<CalendarPanel summary />
				<section className="panel settings-panel">
					<p className="eyebrow">QUOTA PERSONALE</p>
					<h2>{Math.min(quota.data.monthly_commands, 100)} comandi al mese</h2>
					<p className="muted">
						La quota comprende i comandi vocali e scritti dell’assistente.
					</p>
					<Link className="button primary" href="/agenda/assistente">
						Apri l’assistente
					</Link>
				</section>
			</div>
		</>
	);
}
