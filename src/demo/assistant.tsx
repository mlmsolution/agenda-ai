"use client";

import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import {
	alternativesFor,
	conflictFor,
	dateLabel,
	type Draft,
	eventsFor,
	exampleCommands,
	parseCommand,
	timeLabel,
} from "./model";
import { ScreenHeading } from "./shared";
import { useDemo } from "./store";

type Message = { id: number; kind: "utente" | "assistente"; text: string };
const initial: Message[] = [
	{
		id: 0,
		kind: "assistente",
		text: "Ciao! Posso riepilogare gli appuntamenti o aiutarti a inserirne uno nel calendario dimostrativo.",
	},
];

export function Assistant() {
	const {
		profile,
		events,
		preferences,
		addAppointment,
		updateMember,
		paused,
		budget,
		members,
	} = useDemo();
	const [messages, setMessages] = useState(initial);
	const [input, setInput] = useState("");
	const [draft, setDraft] = useState<Draft | null>(null);
	const [listening, setListening] = useState(false);
	const [lastRequest, setLastRequest] = useState("");
	const [status, setStatus] = useState("");
	const [saved, setSaved] = useState(false);
	const textarea = useRef<HTMLTextAreaElement>(null);
	const conflict = draft
		? conflictFor(events, draft, preferences.buffer)
		: undefined;
	const alternatives =
		draft && conflict ? alternativesFor(events, draft, preferences) : [];
	const cost =
		members.reduce((total, member) => total + member.used, 0) * 0.005;
	const limited =
		paused || profile.used >= profile.quota || cost + 0.005 > budget;

	function append(kind: Message["kind"], text: string) {
		setMessages((previous) => [
			...previous,
			{ id: previous.length, kind, text },
		]);
	}

	function prepareExample(text: string) {
		setInput(text);
		textarea.current?.focus();
	}

	function handleMic() {
		setListening(!listening);
		if (listening) {
			prepareExample(exampleCommands[0]);
			setStatus(
				"Trascrizione dimostrativa pronta. Puoi correggerla prima di inviare.",
			);
		} else {
			setStatus(
				"Ascolto simulato. Premi di nuovo per vedere una trascrizione di esempio.",
			);
		}
	}

	function send(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const text = input.trim();
		if (!text || limited) return;
		setInput("");
		setStatus("");
		setSaved(false);
		setLastRequest(text);
		setDraft(null);
		append("utente", text);
		const intent = parseCommand(text, preferences.duration);
		updateMember(profile.id, { used: profile.used + 1 });

		if (intent.type === "unknown") {
			append(
				"assistente",
				"Nella demo posso riepilogare o creare appuntamenti. Prova «Fissa una revisione domani alle 15 per 30 minuti».",
			);
			return;
		}
		if (intent.type === "list") {
			const items = eventsFor(events, intent.day);
			const summary = items
				.map((item) => `${timeLabel(item.start)} · ${item.title}`)
				.join("\n");
			append(
				"assistente",
				items.length
					? `Ecco gli appuntamenti di ${dateLabel(intent.day)}.\n${summary}`
					: `Per ${dateLabel(intent.day)} non risultano appuntamenti nella demo.`,
			);
			return;
		}
		setDraft(intent.draft);
		const overlapping = conflictFor(events, intent.draft, preferences.buffer);
		append(
			"assistente",
			overlapping
				? `L’orario si sovrappone a «${overlapping.title}». Scegli una delle alternative disponibili.`
				: "L’orario è libero. Verifica i dettagli e conferma l’inserimento.",
		);
	}

	function choose(option: Draft) {
		setDraft(option);
		append(
			"assistente",
			`Ho selezionato ${dateLabel(option.day)} alle ${timeLabel(option.start)}. Confermi?`,
		);
	}

	function confirm() {
		if (!draft || conflictFor(events, draft, preferences.buffer)) return;
		addAppointment(draft);
		const confirmation = `Ho aggiunto «${draft.title}» al calendario dimostrativo, ${dateLabel(draft.day)} alle ${timeLabel(draft.start)}.`;
		append("assistente", confirmation);
		setDraft(null);
		setSaved(true);
		if (preferences.voice && "speechSynthesis" in window) {
			const voice = window.speechSynthesis
				.getVoices()
				.find((item) => item.localService && /^it\b/i.test(item.lang));
			if (voice) {
				const utterance = new SpeechSynthesisUtterance(confirmation);
				utterance.lang = "it-IT";
				utterance.voice = voice;
				window.speechSynthesis.speak(utterance);
			}
		}
	}

	function edit() {
		setDraft(null);
		prepareExample(lastRequest);
	}

	return (
		<>
			<ScreenHeading eyebrow="PARLA CON LA TUA AGENDA" title="Assistente">
				Prova un comando scritto o simula una richiesta vocale. La demo usa il
				calendario del profilo selezionato.
			</ScreenHeading>
			<div className="assistant-grid">
				<section className="panel chat-panel" aria-label="Conversazione">
					<div className="chat-header">
						<span className="feature-icon">
							<Icon name="spark" />
						</span>
						<div>
							<h2>Assistente Agenda</h2>
							<p className="muted">Conversazione simulata</p>
						</div>
						<span className="status-dot" />
					</div>
					<div className="messages" role="log" aria-label="Messaggi">
						{messages.map((message) => (
							<div className={`message ${message.kind}`} key={message.id}>
								<span>{message.kind === "utente" ? "Tu" : "Agenda AI"}</span>
								<p>{message.text}</p>
							</div>
						))}
					</div>
					{draft && (
						<div className={`draft-card ${conflict ? "conflict" : ""}`}>
							<p className="eyebrow">
								<Icon name={conflict ? "alert" : "calendar"} size={17} />{" "}
								{conflict ? "CONFLITTO DI ORARIO" : "DA CONFERMARE"}
							</p>
							<h3>{draft.title}</h3>
							<p>
								{dateLabel(draft.day)} · {timeLabel(draft.start)} –{" "}
								{timeLabel(draft.start + draft.duration)} · {draft.duration} min
							</p>
							{conflict && (
								<>
									<p className="muted">
										Occupato da {conflict.title} · {timeLabel(conflict.start)} –{" "}
										{timeLabel(conflict.start + conflict.duration)}
									</p>
									{alternatives.length ? (
										<fieldset className="alternatives">
											<legend className="sr-only">Orari alternativi</legend>
											{alternatives.map((option) => (
												<button
													className="button subtle"
													key={`${option.day}-${option.start}`}
													type="button"
													onClick={() => choose(option)}
												>
													<Icon name="clock" size={16} />
													<span>
														{dateLabel(option.day, "short")} ·{" "}
														<strong>{timeLabel(option.start)}</strong>
													</span>
												</button>
											))}
										</fieldset>
									) : (
										<p>
											Non ci sono alternative nella settimana successiva. Prova
											a indicare una data diversa.
										</p>
									)}
								</>
							)}
							<div className="draft-actions">
								{!conflict && (
									<button
										type="button"
										className="button primary"
										onClick={confirm}
									>
										<Icon name="check" size={17} /> Conferma appuntamento
									</button>
								)}
								<button type="button" className="button subtle" onClick={edit}>
									Modifica richiesta
								</button>
								<button
									type="button"
									className="button subtle"
									onClick={() => {
										setDraft(null);
										append("assistente", "Richiesta annullata.");
									}}
								>
									Annulla
								</button>
							</div>
						</div>
					)}
					{saved && (
						<div className="saved-message">
							<Icon name="check" size={19} /> Appuntamento aggiunto nella demo.{" "}
							<Link href="/demo/calendario">Apri il calendario</Link>
						</div>
					)}
					<form onSubmit={send} className="chat-form">
						<label htmlFor="command">Scrivi un comando</label>
						<textarea
							id="command"
							ref={textarea}
							value={input}
							onChange={(event) => setInput(event.target.value)}
							placeholder="Es. Fissa una revisione domani alle 15"
							rows={2}
							maxLength={250}
						/>
						<div className="section-line">
							<span className="muted">Giorni e orari della demo</span>
							<button
								className="button primary"
								disabled={!input.trim() || limited}
								type="submit"
							>
								Invia comando <Icon name="arrow" size={17} />
							</button>
						</div>
						{limited && (
							<p className="form-feedback" role="status">
								Comandi sospesi o limite dimostrativo raggiunto. Il calendario è
								ancora disponibile.
							</p>
						)}
					</form>
				</section>
				<aside className="assistant-side">
					<section className="panel simulated-voice">
						<p className="eyebrow">COMANDO VOCALE</p>
						<button
							className={`voice-orb ${listening ? "listening" : ""}`}
							aria-label={
								listening
									? "Ferma la simulazione vocale"
									: "Simula un comando vocale"
							}
							onClick={handleMic}
							type="button"
						>
							<Icon name={listening ? "stop" : "mic"} size={32} />
						</button>
						<h2>{listening ? "Ascolto simulato" : "Prova la voce"}</h2>
						<p className="muted" role="status">
							{status ||
								"Premi il microfono per provare una trascrizione di esempio."}
						</p>
					</section>
					<section className="panel example-panel">
						<p className="eyebrow">PROVA A CHIEDERE</p>
						<h2>Comandi di esempio</h2>
						{exampleCommands.map((example) => (
							<button
								type="button"
								className="example-button"
								key={example}
								onClick={() => prepareExample(example)}
							>
								<span>{example}</span>
								<Icon name="diagonal" size={16} />
							</button>
						))}
					</section>
				</aside>
			</div>
		</>
	);
}
