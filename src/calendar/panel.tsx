"use client";

import { Temporal } from "@js-temporal/polyfill";
import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { eventInstant, localInstant, zoned } from "./availability";
import {
	calendarApi,
	type CalendarCommand,
	type CalendarEvent,
	type CalendarInfo,
	type Draft,
	type Span,
	zone,
} from "./contracts";
import "./panel.css";

type View = "giorno" | "settimana" | "mese";
type VisibleEvent = CalendarEvent & { editable: boolean };
type Check = { available?: boolean; saved?: boolean; alternatives?: Span[] };
type FormState = {
	title: string;
	start: string;
	end: string;
	frequency: string;
	count: number;
};
const today = () => Temporal.Now.plainDateISO(zone).toString();
const formatter = new Intl.DateTimeFormat("it-IT", {
	timeZone: zone,
	weekday: "short",
	day: "numeric",
	month: "short",
	hour: "2-digit",
	minute: "2-digit",
});
const display = (iso: string) => formatter.format(new Date(iso));

function daysFor(view: View, anchor: string) {
	const day = Temporal.PlainDate.from(anchor);
	const base = view === "mese" ? day.with({ day: 1 }) : day;
	const start =
		view === "giorno" ? day : base.subtract({ days: base.dayOfWeek - 1 });
	const count = view === "mese" ? 42 : view === "settimana" ? 7 : 1;
	return Array.from({ length: count }, (_, index) =>
		start.add({ days: index }).toString(),
	);
}

async function request<T>(
	signal?: AbortSignal,
	command?: CalendarCommand,
): Promise<T> {
	const response = await fetch(calendarApi, {
		signal,
		cache: "no-store",
		...(command && {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(command),
		}),
	});
	const data = await response.json();
	if (!response.ok) throw new Error(data.error ?? "Richiesta non riuscita.");
	return data;
}

function draftInput(anchor: string): FormState {
	return {
		title: "",
		start: `${anchor}T09:00`,
		end: `${anchor}T09:30`,
		frequency: "",
		count: 2,
	};
}

export function CalendarPanel({ summary = false }: { summary?: boolean }) {
	const [view, setView] = useState<View>("giorno");
	const [anchor, setAnchor] = useState(today);
	const [availableCalendars, setCalendars] = useState<CalendarInfo[]>([]);
	const [connected, setConnected] = useState<boolean | null>(null);
	const [selected, select] = useState("");
	const [conflicts, setConflicts] = useState<string[]>([]);
	const [list, setList] = useState<VisibleEvent[]>([]);
	const [form, setForm] = useState<FormState | null>(null);
	const [editing, setEditing] = useState<VisibleEvent | null>(null);
	const [alternatives, setAlternatives] = useState<Span[]>([]);
	const [requestId, setRequestId] = useState("");
	const [error, setError] = useState("");
	const [listError, setListError] = useState("");
	const [notice, setNotice] = useState("");
	const [version, refresh] = useState(0);
	const [pending, setPending] = useState(false);
	const [confirmation, setConfirmation] = useState<{
		label: string;
		title: string;
		run: () => Promise<void>;
	} | null>(null);
	const [loading, setLoading] = useState(false);
	const days = daysFor(view, anchor);
	const start = localInstant(days[0]);
	const end = localInstant(
		Temporal.PlainDate.from(days[days.length - 1])
			.add({ days: 1 })
			.toString(),
	);

	useEffect(() => {
		const controller = new AbortController();
		request<{ connected: boolean; calendars: CalendarInfo[] }>(
			controller.signal,
		)
			.then((result) => {
				setConnected(result.connected);
				setCalendars(result.calendars);
				select(
					(
						result.calendars.find((calendar) => calendar.primary) ??
						result.calendars[0]
					)?.id ?? "",
				);
			})
			.catch((error) => {
				if (!controller.signal.aborted) setError(error.message);
			});
		return () => controller.abort();
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: version ricarica gli eventi dopo una scrittura.
	useEffect(() => {
		if (!selected) return;
		const controller = new AbortController();
		setLoading(true);
		setListError("");
		setList([]);
		request<{ events: VisibleEvent[] }>(controller.signal, {
			operation: "events",
			calendar: selected,
			start,
			end,
		})
			.then((result) => setList(result.events))
			.catch((error) => {
				if (!controller.signal.aborted) setListError(error.message);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [selected, start, end, version]);

	function resetForm() {
		setConfirmation(null);
		setForm(null);
		setEditing(null);
		setAlternatives([]);
	}

	function move(direction: 1 | -1) {
		const date = Temporal.PlainDate.from(anchor);
		setAnchor(
			(view === "mese"
				? date.add({ months: direction })
				: date.add({ days: direction * (view === "settimana" ? 7 : 1) })
			).toString(),
		);
	}

	function begin(event?: VisibleEvent) {
		setConfirmation(null);
		setError("");
		setNotice("");
		setAlternatives([]);
		setRequestId(crypto.randomUUID());
		setEditing(event ?? null);
		setForm(
			event
				? {
						...draftInput(anchor),
						title: event.summary ?? "",
						start: zoned(eventInstant(event.start))
							.toPlainDateTime()
							.toString({ smallestUnit: "second" }),
						end: zoned(eventInstant(event.end))
							.toPlainDateTime()
							.toString({ smallestUnit: "second" }),
					}
				: draftInput(anchor),
		);
	}

	function change<K extends keyof FormState>(key: K, value: FormState[K]) {
		setConfirmation(null);
		setForm((current) => current && { ...current, [key]: value });
		setAlternatives([]);
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!form || pending) return;
		const operation = (
			event.nativeEvent as SubmitEvent
		).submitter?.getAttribute("value");
		if (operation === "availability") {
			setConfirmation(null);
			await save(operation);
			return;
		}
		setConfirmation({
			label: editing ? "Conferma modifica" : "Conferma creazione",
			title: form.title,
			run: () => save("save"),
		});
	}

	async function save(operation: "availability" | "save") {
		if (!form || pending) return;
		setError("");
		setNotice("");
		setPending(true);
		setAlternatives([]);
		try {
			const draft: Draft = {
				title: form.title,
				start: localInstant(form.start.slice(0, 10), form.start.slice(11)),
				end: localInstant(form.end.slice(0, 10), form.end.slice(11)),
				...(form.frequency && {
					recurrence: {
						frequency: form.frequency === "DAILY" ? "DAILY" : "WEEKLY",
						count: form.count,
					},
				}),
			};
			const common = { calendar: selected, conflicts, draft };
			const command: CalendarCommand =
				operation === "availability"
					? { operation, ...common }
					: editing?.etag
						? {
								operation: "update",
								...common,
								event: editing.id,
								etag: editing.etag,
								confirmed: true,
							}
						: { operation: "create", ...common, requestId, confirmed: true };
			const result = await request<Check>(undefined, command);
			setAlternatives(result.alternatives ?? []);
			if (result.saved) {
				resetForm();
				refresh((value) => value + 1);
				setNotice("Appuntamento salvato.");
			} else if (result.available)
				setNotice(
					"Orario disponibile. La disponibilità verrà ricontrollata al salvataggio.",
				);
			else
				setNotice(
					result.alternatives?.length
						? "Orario non disponibile. Scegli un’alternativa."
						: "Orario non disponibile. Prova una data diversa.",
				);
		} catch (error) {
			setError(
				error instanceof RangeError
					? "L’orario selezionato è ambiguo o non esiste per il cambio dell’ora. Scegli un altro orario."
					: error instanceof Error
						? error.message
						: "Salvataggio non riuscito.",
			);
		} finally {
			setPending(false);
		}
	}

	async function remove(event: VisibleEvent) {
		if (!event.etag || pending) return;
		setPending(true);
		setNotice("");
		setError("");
		try {
			await request(undefined, {
				operation: "delete",
				calendar: selected,
				event: event.id,
				etag: event.etag,
				confirmed: true,
			});
			resetForm();
			refresh((value) => value + 1);
			setNotice("Appuntamento eliminato.");
		} catch (error) {
			setError(
				error instanceof Error ? error.message : "Eliminazione non riuscita.",
			);
		} finally {
			setPending(false);
		}
	}

	return (
		<section
			className="panel settings-panel real-calendar"
			aria-label={summary ? "Appuntamenti di oggi" : "Google Calendar"}
		>
			{summary && <h2>Appuntamenti di oggi</h2>}
			{(error || listError) && (
				<p role="alert">
					{error || listError}{" "}
					<Link className="text-link" href="/agenda/impostazioni">
						Impostazioni
					</Link>
				</p>
			)}
			{notice && <p role="status">{notice}</p>}
			{confirmation && (
				<div className="button-pair">
					<p role="status">
						{confirmation.title} ·{" "}
						{availableCalendars.find((item) => item.id === selected)?.summary}
					</p>
					<button
						type="button"
						className="button primary small-button"
						onClick={() => {
							setConfirmation(null);
							void confirmation.run();
						}}
					>
						{confirmation.label}
					</button>
					<button
						type="button"
						className="button subtle small-button"
						onClick={() => setConfirmation(null)}
					>
						Annulla conferma
					</button>
				</div>
			)}
			{connected === null && !error && (
				<p className="muted">Verifica del collegamento…</p>
			)}
			{connected === false && (
				<p>
					<Link className="text-link" href="/agenda/impostazioni">
						Collega Google Calendar dalle impostazioni
					</Link>
				</p>
			)}
			{connected && !availableCalendars.length && (
				<p>Nessun calendario di tua proprietà trovato.</p>
			)}
			{selected && (
				<>
					<div className="calendar-toolbar">
						<label>
							Calendario{" "}
							<select
								value={selected}
								disabled={pending}
								onChange={(event) => {
									select(event.target.value);
									setError("");
									resetForm();
								}}
							>
								{availableCalendars.map((calendar) => (
									<option key={calendar.id} value={calendar.id}>
										{calendar.summary}
									</option>
								))}
							</select>
						</label>
						{summary ? (
							<Link className="text-link" href="/agenda/calendario">
								Apri il calendario
							</Link>
						) : (
							<div className="segmented">
								{(["giorno", "settimana", "mese"] as const).map((item) => (
									<button
										type="button"
										key={item}
										aria-pressed={view === item}
										onClick={() => setView(item)}
									>
										{item}
									</button>
								))}
							</div>
						)}
					</div>
					{!summary && (
						<div className="calendar-toolbar">
							<div className="button-pair">
								<button
									type="button"
									className="button subtle small-button"
									onClick={() => move(-1)}
									aria-label="Periodo precedente"
								>
									‹
								</button>
								<button
									type="button"
									className="button subtle small-button"
									onClick={() => setAnchor(today())}
								>
									Oggi
								</button>
								<button
									type="button"
									className="button subtle small-button"
									onClick={() => move(1)}
									aria-label="Periodo successivo"
								>
									›
								</button>
							</div>
							<h2>
								{new Intl.DateTimeFormat("it-IT", {
									timeZone: zone,
									month: "long",
									year: "numeric",
									...(view !== "mese" && { day: "numeric" }),
								}).format(new Date(localInstant(anchor)))}
							</h2>
							<button
								type="button"
								className="button primary small-button"
								disabled={pending}
								onClick={() => begin()}
							>
								Nuovo appuntamento
							</button>
						</div>
					)}
					{form && (
						<form className="real-calendar-form" onSubmit={submit}>
							<h3>
								{editing ? "Modifica appuntamento" : "Nuovo appuntamento"}
							</h3>
							<fieldset disabled={pending}>
								<label>
									Titolo{" "}
									<input
										required
										maxLength={200}
										value={form.title}
										onChange={(event) => change("title", event.target.value)}
									/>
								</label>
								<label>
									Inizio (Europe/Rome){" "}
									<input
										type="datetime-local"
										required
										step="1"
										value={form.start}
										onChange={(event) => change("start", event.target.value)}
									/>
								</label>
								<label>
									Fine (Europe/Rome){" "}
									<input
										type="datetime-local"
										required
										step="1"
										value={form.end}
										onChange={(event) => change("end", event.target.value)}
									/>
								</label>
								{!editing && (
									<label>
										Ripetizione{" "}
										<select
											value={form.frequency}
											onChange={(event) =>
												change("frequency", event.target.value)
											}
										>
											<option value="">Nessuna</option>
											<option value="DAILY">Giornaliera</option>
											<option value="WEEKLY">Settimanale</option>
										</select>
									</label>
								)}
								{form.frequency && (
									<label>
										Numero di occorrenze{" "}
										<input
											type="number"
											min={2}
											max={12}
											required
											value={form.count}
											onChange={(event) =>
												change("count", Number(event.target.value))
											}
										/>
									</label>
								)}
							</fieldset>
							{availableCalendars.some(
								(calendar) => calendar.id !== selected,
							) && (
								<fieldset disabled={pending}>
									<legend>
										Altri calendari da controllare per i conflitti
									</legend>
									{availableCalendars
										.filter((calendar) => calendar.id !== selected)
										.map((calendar) => (
											<label key={calendar.id}>
												<input
													type="checkbox"
													checked={conflicts.includes(calendar.id)}
													disabled={
														conflicts.length >= 10 &&
														!conflicts.includes(calendar.id)
													}
													onChange={(event) => {
														setConfirmation(null);
														setConflicts((values) =>
															event.target.checked
																? [...values, calendar.id]
																: values.filter((id) => id !== calendar.id),
														);
														setAlternatives([]);
													}}
												/>{" "}
												{calendar.summary}
											</label>
										))}
								</fieldset>
							)}
							{alternatives.length > 0 && (
								<div className="button-pair">
									{alternatives.map((slot) => (
										<button
											className="button subtle small-button"
											key={slot.start}
											type="button"
											onClick={() => {
												setConfirmation(null);
												setForm({
													...form,
													start: zoned(slot.start).toPlainDateTime().toString(),
													end: zoned(slot.end).toPlainDateTime().toString(),
												});
												setAlternatives([]);
												setNotice(
													"Alternativa selezionata. Conferma per salvare.",
												);
											}}
										>
											{display(slot.start)}
										</button>
									))}
								</div>
							)}
							<div className="button-pair">
								{!editing && (
									<button
										className="button subtle small-button"
										type="submit"
										value="availability"
										disabled={pending}
									>
										Verifica orario
									</button>
								)}
								<button
									className="button primary small-button"
									type="submit"
									value="save"
									disabled={pending}
								>
									Salva
								</button>
								<button
									className="button subtle small-button"
									type="button"
									disabled={pending}
									onClick={resetForm}
								>
									Annulla
								</button>
							</div>
						</form>
					)}
					{loading ? (
						<p role="status">Caricamento appuntamenti…</p>
					) : listError ? null : (
						<div className={view === "mese" ? "real-month" : "real-period"}>
							{days.map((day) => {
								const nextDay = Temporal.PlainDate.from(day)
									.add({ days: 1 })
									.toString();
								const entries = list.filter((entry) =>
									entry.start.date && entry.end.date
										? entry.start.date <= day && entry.end.date > day
										: Date.parse(eventInstant(entry.start)) <
												Date.parse(localInstant(nextDay)) &&
											Date.parse(eventInstant(entry.end)) >
												Date.parse(localInstant(day)),
								);
								return (
									<section className="real-day" key={day}>
										<h3>
											{Temporal.PlainDate.from(day).toLocaleString("it-IT", {
												weekday: "short",
												day: "numeric",
												month: "short",
											})}
										</h3>
										{entries.length ? (
											<ul className="real-events">
												{entries.map((entry) => (
													<li key={entry.id}>
														<strong>
															{entry.summary || "Appuntamento senza titolo"}
														</strong>
														<small>
															{entry.start.date
																? "Intera giornata"
																: display(eventInstant(entry.start))}
															{entry.recurringEventId && " · Ricorrente"}
														</small>
														{!summary && entry.editable && entry.etag && (
															<div className="button-pair">
																{!entry.start.date && (
																	<button
																		type="button"
																		className="text-link"
																		disabled={pending}
																		onClick={() => begin(entry)}
																	>
																		Modifica
																	</button>
																)}
																<button
																	type="button"
																	className="text-link"
																	disabled={pending}
																	onClick={() =>
																		setConfirmation({
																			label: "Conferma eliminazione",
																			title:
																				entry.summary ||
																				"Appuntamento senza titolo",
																			run: () => remove(entry),
																		})
																	}
																>
																	Elimina
																</button>
															</div>
														)}
													</li>
												))}
											</ul>
										) : (
											<p className="muted">Nessun appuntamento</p>
										)}
									</section>
								);
							})}
						</div>
					)}
				</>
			)}
		</section>
	);
}
