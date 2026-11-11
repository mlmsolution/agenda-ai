import { PreferencesForm } from "@/account/forms";
import type { Preferences } from "@/account/preferences";
import { requireAccount } from "@/auth/server";
import { oauthPath, readConnection } from "@/calendar/google";
import { InstallApp } from "@/components/pwa";

const calendarMessages: Record<string, string> = {
	collegato: "Google Calendar è collegato.",
	scollegato: "Il collegamento è stato revocato.",
	annullato: "Il consenso è stato annullato o è scaduto. Riprova.",
	"account-diverso":
		"Seleziona lo stesso account Google che usi per accedere ad Agenda AI.",
	"gia-collegato": "Google Calendar è già collegato.",
	errore: "Operazione non riuscita. Verifica il collegamento e riprova.",
};

export default async function PersonalSettings({
	searchParams,
}: {
	searchParams: Promise<{ calendario?: string }>;
}) {
	const owner = await requireAccount();
	const { client, profile } = owner;
	const { calendario } = await searchParams;
	const calendarStatus =
		calendario && Object.hasOwn(calendarMessages, calendario)
			? calendarMessages[calendario]
			: null;
	const connection = await readConnection(owner)
		.then((row) => Boolean(row))
		.catch(() => null);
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
							Il collegamento usa un consenso separato dall’accesso ad Agenda
							AI.
						</p>
						{calendarStatus && <p role="status">{calendarStatus}</p>}
						{connection === null ? (
							<p role="alert">Stato del collegamento non disponibile.</p>
						) : (
							<form
								method="post"
								action={oauthPath + (connection ? "/scollega" : "/collega")}
							>
								<p>
									<span className="badge">
										{connection ? "COLLEGATO" : "SCOLLEGATO"}
									</span>
								</p>
								<button className="button subtle small-button" type="submit">
									{connection
										? "Scollega Google Calendar"
										: "Collega Google Calendar"}
								</button>
							</form>
						)}
					</section>
					<InstallApp />
				</div>
			</div>
		</>
	);
}
