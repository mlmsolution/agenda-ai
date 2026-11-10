"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { Icon } from "@/components/icon";
import { InstallApp } from "@/components/pwa";
import { ThemeToggle } from "@/components/preferences-theme";
import { dayNames } from "./model";
import { ScreenHeading } from "./shared";
import { useDemo } from "./store";

export function Settings() {
	const { preferences, savePreferences, profile } = useDemo();
	const [draft, setDraft] = useState(preferences);
	const [message, setMessage] = useState("");

	function save(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (draft.workStart >= draft.workEnd || !draft.days.length) {
			setMessage(
				"Imposta un orario di fine successivo all’inizio e scegli almeno un giorno lavorativo.",
			);
			return;
		}
		savePreferences(draft);
		setMessage("Preferenze salvate per questo profilo dimostrativo.");
	}

	return (
		<>
			<ScreenHeading eyebrow="PERSONALIZZA IL TUO SPAZIO" title="Impostazioni">
				Le preferenze si applicano al profilo dimostrativo selezionato.
			</ScreenHeading>
			<div className="settings-grid">
				<form className="panel settings-panel" onSubmit={save}>
					<div className="panel-heading">
						<span className="feature-icon">
							<Icon name="clock" />
						</span>
						<div>
							<h2>Orari e disponibilità</h2>
							<p className="muted">Usati per cercare orari alternativi.</p>
						</div>
					</div>
					<div className="form-grid">
						<label>
							Inizio giornata
							<input
								required
								type="time"
								value={draft.workStart}
								onChange={(event) =>
									setDraft({ ...draft, workStart: event.target.value })
								}
							/>
						</label>
						<label>
							Fine giornata
							<input
								required
								type="time"
								value={draft.workEnd}
								onChange={(event) =>
									setDraft({ ...draft, workEnd: event.target.value })
								}
							/>
						</label>
						<label>
							Durata predefinita
							<select
								value={draft.duration}
								onChange={(event) =>
									setDraft({ ...draft, duration: Number(event.target.value) })
								}
							>
								{[15, 30, 45, 60, 90, 120].map((value) => (
									<option key={value} value={value}>
										{value} minuti
									</option>
								))}
							</select>
						</label>
						<label>
							Margine tra impegni
							<select
								value={draft.buffer}
								onChange={(event) =>
									setDraft({ ...draft, buffer: Number(event.target.value) })
								}
							>
								{[0, 5, 10, 15, 30].map((value) => (
									<option key={value} value={value}>
										{value} minuti
									</option>
								))}
							</select>
						</label>
					</div>
					<fieldset className="work-days">
						<legend>Giorni lavorativi</legend>
						<div>
							{dayNames.map((name, index) => {
								const weekday = (index + 1) % 7;
								const selected = draft.days.includes(weekday);
								return (
									<button
										key={name}
										type="button"
										aria-pressed={selected}
										onClick={() =>
											setDraft({
												...draft,
												days: selected
													? draft.days.filter((day) => day !== weekday)
													: [...draft.days, weekday],
											})
										}
									>
										{name}
									</button>
								);
							})}
						</div>
					</fieldset>
					<label className="check-row">
						<input
							type="checkbox"
							checked={draft.lunch}
							onChange={(event) =>
								setDraft({ ...draft, lunch: event.target.checked })
							}
						/>
						<span>Pausa pranzo · 13:00–14:00</span>
					</label>
					<label className="check-row">
						<input
							type="checkbox"
							checked={draft.voice}
							onChange={(event) =>
								setDraft({ ...draft, voice: event.target.checked })
							}
						/>
						<span>
							Pronuncia la conferma se il dispositivo offre una voce italiana
							locale
						</span>
					</label>
					<button type="submit" className="button primary">
						<Icon name="check" size={17} /> Salva preferenze
					</button>
					{message && (
						<p className="form-feedback" role="status">
							{message}
						</p>
					)}
				</form>
				<div className="settings-aside">
					<InstallApp />
					<section className="panel settings-panel">
						<div className="panel-heading">
							<span className="feature-icon">
								<Icon name="sun" />
							</span>
							<div>
								<h2>Aspetto e lingua</h2>
								<p className="muted">Preferenze di visualizzazione.</p>
							</div>
						</div>
						<div className="setting-row">
							<span>Tema chiaro o scuro</span>
							<ThemeToggle />
						</div>
						<div className="setting-row">
							<span>Lingua</span>
							<strong>Italiano</strong>
						</div>
						<div className="setting-row">
							<span>Fuso orario della demo</span>
							<strong>Europa/Roma</strong>
						</div>
					</section>
					<section className="panel settings-panel">
						<div className="panel-heading">
							<span className="feature-icon mint">
								<Icon name="calendar" />
							</span>
							<div>
								<h2>Google Calendar</h2>
								<p className="muted">
									Collegamento disponibile nelle prossime fasi.
								</p>
							</div>
						</div>
						<span className="badge">SCOLLEGATO</span>
					</section>
					{profile.role === "ADMIN" && (
						<section className="panel settings-panel">
							<div className="panel-heading">
								<span className="feature-icon">
									<Icon name="chart" />
								</span>
								<div>
									<h2>Amministrazione</h2>
									<p className="muted">Consumi e profili dimostrativi.</p>
								</div>
							</div>
							<Link className="text-link" href="/demo/amministrazione">
								Apri amministrazione <Icon name="arrow" size={16} />
							</Link>
						</section>
					)}
				</div>
			</div>
		</>
	);
}
