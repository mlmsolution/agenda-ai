import { PreferencesForm } from "@/account/forms";
import type { Preferences } from "@/account/preferences";
import { requireAccount } from "@/auth/server";
import { InstallApp } from "@/components/pwa";

export default async function PersonalSettings() {
	const { client, profile } = await requireAccount();
	const preferences = await client
		.from("preferences")
		.select(
			"work_start,work_end,work_days,appointment_minutes,buffer_minutes,lunch_break,spoken_confirmation",
		)
		.eq("user_id", profile.id)
		.single<Preferences>();
	if (preferences.error)
		throw new Error("Impossibile caricare le preferenze personali.");

	return (
		<>
			<div className="screen-heading">
				<div>
					<p className="eyebrow">IL TUO ACCOUNT</p>
					<h1>Impostazioni</h1>
					<p className="screen-intro">
						Le preferenze vengono salvate nel tuo profilo.
					</p>
				</div>
			</div>
			<div className="settings-grid">
				<section className="panel settings-panel">
					<div className="panel-heading">
						<h2>Orari e disponibilità</h2>
					</div>
					<PreferencesForm preferences={preferences.data} />
				</section>
				<div className="settings-aside">
					<section className="panel settings-panel">
						<h2>Lingua e fuso orario</h2>
						<div className="setting-row">
							<span>Lingua</span>
							<strong>Italiano</strong>
						</div>
						<div className="setting-row">
							<span>Fuso orario</span>
							<strong>Europa/Roma</strong>
						</div>
					</section>
					<section className="panel settings-panel">
						<h2>Google Calendar</h2>
						<p className="muted">
							Il calendario richiederà un consenso separato dal login. Potrai
							collegarlo nella prossima fase.
						</p>
						<span className="badge">SCOLLEGATO</span>
					</section>
					<InstallApp />
				</div>
			</div>
		</>
	);
}
