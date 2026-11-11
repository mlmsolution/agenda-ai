import Link from "next/link";
import { requireAccount } from "@/auth/server";
import { Icon } from "@/components/icon";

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
				<section className="panel settings-panel">
					<span className="feature-icon">
						<Icon name="calendar" />
					</span>
					<h2>La tua agenda</h2>
					<p className="muted">
						Google Calendar è scollegato. Il collegamento al calendario sarà
						disponibile nella prossima fase della beta.
					</p>
					<Link href="/agenda/impostazioni" className="text-link">
						Apri le impostazioni <Icon name="arrow" size={16} />
					</Link>
				</section>
				<section className="panel settings-panel">
					<p className="eyebrow">QUOTA PERSONALE</p>
					<h2>{quota.data.monthly_commands} comandi al mese</h2>
					<p className="muted">
						La quota è configurata per il tuo account. L’assistente verrà
						attivato nelle prossime fasi.
					</p>
				</section>
			</div>
		</>
	);
}
