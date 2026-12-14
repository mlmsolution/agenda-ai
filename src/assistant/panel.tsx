"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { calendarApi, type CalendarInfo } from "@/calendar/contracts";
import { Icon } from "@/components/icon";
import { wavDuration } from "./audio";
import { listen } from "./browser-voice";
import { microphone } from "./microphone";

type Result = {
	message: string;
	context?: string;
	entries?: { id: string; label: string }[];
	alternatives?: string[];
	confirm?: boolean;
	eventUrl?: string;
};
const assistantApi = "/api/agenda/assistente";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
	const response = await fetch(path, { ...init, cache: "no-store" });
	const result = await response.json();
	if (!response.ok) throw new Error(result.error ?? "Richiesta non riuscita.");
	return result;
}

export function AssistantPanel({
	enabled,
	speech,
	direct = false,
}: {
	enabled: boolean;
	speech: boolean;
	direct?: boolean;
}) {
	const router = useRouter();
	const [calendars, setCalendars] = useState<CalendarInfo[]>([]);
	const [calendar, setCalendar] = useState("");
	const [conflicts, setConflicts] = useState<string[]>([]);
	const [text, setText] = useState("");
	const [result, setResult] = useState<Result | null>(null);
	const [error, setError] = useState("");
	const [pending, setPending] = useState(false);
	const [recording, setRecording] = useState(false);
	const [audio, setAudio] = useState<ArrayBuffer | null>(null);
	const commandId = useRef<string | null>(null);
	const recorder = useRef<Awaited<ReturnType<typeof microphone>> | null>(null);
	const mounted = useRef(true);
	const busy = useRef(false);
	const stopBrowser = useRef<(() => void) | null>(null);
	const [speaking, setSpeaking] = useState(false);
	const [speakEnabled, setSpeakEnabled] = useState(speech);
	const [conversation, setConversation] = useState(false);
	const conversationActive = useRef(false);
	const resumeListening = useRef<() => void>(() => undefined);
	const speakingActive = useRef(false);
	useEffect(() => {
		resumeListening.current = recordBrowser;
	});

	function stopConversation() {
		conversationActive.current = false;
		setConversation(false);
		stopBrowser.current?.();
		stopBrowser.current = null;
		setRecording(false);
		window.speechSynthesis?.cancel();
		speakingActive.current = false;
		setSpeaking(false);
	}

	useEffect(() => {
		const controller = new AbortController();
		mounted.current = true;
		request<{ calendars: CalendarInfo[] }>(calendarApi, {
			signal: controller.signal,
		})
			.then((data) => setCalendars(data.calendars))
			.catch((error) => {
				if (!controller.signal.aborted) setError(error.message);
			});
		return () => {
			mounted.current = false;
			conversationActive.current = false;
			controller.abort();
			recorder.current?.cancel();
			stopBrowser.current?.();
			window.speechSynthesis?.cancel();
		};
	}, []);

	function speak(message: string) {
		if (
			!speakEnabled ||
			!window.speechSynthesis ||
			typeof SpeechSynthesisUtterance === "undefined"
		) {
			if (direct) stopConversation();
			return;
		}
		const utterance = new SpeechSynthesisUtterance(message);
		utterance.lang = "it-IT";
		// Alcune voci del dispositivo dipendono da servizi di rete.
		const voice = window.speechSynthesis
			.getVoices()
			.find(
				(item) => item.localService && item.lang.toLowerCase().startsWith("it"),
			);
		if (!voice) {
			stopConversation();
			if (direct)
				setError(
					"Voce italiana locale non disponibile. La proposta è visibile sullo schermo.",
				);
			return;
		}
		utterance.voice = voice;
		window.speechSynthesis.cancel();
		speakingActive.current = true;
		setSpeaking(true);
		utterance.onend = () => {
			speakingActive.current = false;
			setSpeaking(false);
			if (mounted.current && conversationActive.current)
				resumeListening.current();
		};
		utterance.onerror = () => stopConversation();
		window.speechSynthesis.speak(utterance);
	}

	async function run(task: () => Promise<void>) {
		if (busy.current) return;
		busy.current = true;
		setPending(true);
		setError("");
		try {
			await task();
		} catch (error) {
			stopConversation();
			const name = error instanceof DOMException ? error.name : "";
			setError(
				name === "NotAllowedError"
					? "Consenti l’accesso al microfono nelle impostazioni del browser."
					: name === "NotFoundError"
						? "Nessun microfono disponibile."
						: name === "NotReadableError"
							? "Il microfono è occupato o non disponibile."
							: error instanceof Error
								? error.message
								: "Operazione non riuscita.",
			);
		} finally {
			busy.current = false;
			setPending(false);
		}
	}

	function recordBrowser() {
		if (
			!mounted.current ||
			!calendar ||
			busy.current ||
			speakingActive.current ||
			stopBrowser.current
		)
			return;
		setError("");
		try {
			stopBrowser.current = listen(
				(spoken) => submitText(spoken),
				(message) => {
					stopConversation();
					setError(message);
				},
				() => {
					stopBrowser.current = null;
					setRecording(false);
				},
			);
			setRecording(true);
		} catch (error) {
			setError(
				error instanceof Error ? error.message : "Microfono non disponibile.",
			);
		}
	}

	function record() {
		void run(async () => {
			window.speechSynthesis?.cancel();
			setAudio(null);
			const active = await microphone((data) => {
				recorder.current = null;
				if (!mounted.current) return;
				setRecording(false);
				setAudio(data);
				if (!data) setError("La registrazione è vuota.");
			});
			if (!mounted.current) {
				active.cancel();
				return;
			}
			recorder.current = active;
			setRecording(true);
		});
	}

	function transcribe() {
		if (!audio || !enabled) return;
		void run(async () => {
			const id = crypto.randomUUID();
			setAudio(null);
			const data = await request<{ transcript: string }>(assistantApi, {
				method: "POST",
				headers: { "Content-Type": "audio/wav", "X-Agenda-Command": id },
				body: audio,
			});
			router.refresh();
			commandId.current = id;
			setText(data.transcript);
		});
	}

	function send(payload: Record<string, unknown>) {
		void run(async () => {
			const data = await request<Result>(assistantApi, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			setResult(data);
			router.refresh();
			speak(
				[
					data.message,
					...(data.entries ?? []).map((entry) => entry.label),
				].join(" "),
			);
		});
	}

	function submit(event: FormEvent) {
		event.preventDefault();
		if (recording || speaking) return;
		submitText(text);
	}

	function submitText(value: string) {
		if (!enabled || !calendar || !value.trim() || busy.current) return;
		const id = commandId.current ?? crypto.randomUUID();
		commandId.current = id;
		send({
			operation: "interpret",
			id,
			text: value,
			calendar,
			conflicts: conflicts.filter((item) => item !== calendar),
			context: !direct && result?.confirm ? undefined : result?.context,
		});
		setText("");
		commandId.current = null;
	}

	const duration = audio ? wavDuration(new Uint8Array(audio)) : null;
	return (
		<section className="panel settings-panel real-calendar">
			{direct && (
				<p className="muted">
					Creazione e spostamento vengono eseguiti direttamente. Per cancellare
					chiediamo conferma.
				</p>
			)}
			{direct && (
				<label>
					<input
						type="checkbox"
						checked={speakEnabled}
						disabled={pending || recording || speaking}
						onChange={(event) => setSpeakEnabled(event.target.checked)}
					/>{" "}
					Leggi le risposte
				</label>
			)}
			{!enabled && (
				<p role="status">
					Trascrizione e interpretazione saranno disponibili dopo l’attivazione
					di OpenAI. Puoi provare il microfono in locale.
				</p>
			)}
			{error && <p role="alert">{error}</p>}
			{pending && <p role="status">Operazione in corso…</p>}
			<label>
				Calendario{" "}
				<select
					value={calendar}
					disabled={pending || recording}
					onChange={(event) => {
						setCalendar(event.target.value);
						setConflicts([]);
						setResult(null);
					}}
				>
					<option value="">Scegli il calendario</option>
					{calendars.map((item) => (
						<option key={item.id} value={item.id}>
							{item.summary}
						</option>
					))}
				</select>
			</label>
			{!calendars.length && (
				<Link
					className="text-link"
					href={direct ? "/accedi" : "/agenda/impostazioni"}
				>
					{direct
						? "Accedi di nuovo con Google"
						: "Gestisci il collegamento a Google Calendar"}
				</Link>
			)}
			{calendar && calendars.length > 1 && (
				<details>
					<summary>Altri calendari da controllare per i conflitti</summary>
					{calendars
						.filter((item) => item.id !== calendar)
						.map((item) => (
							<p key={item.id}>
								<label>
									<input
										type="checkbox"
										checked={conflicts.includes(item.id)}
										disabled={
											pending ||
											recording ||
											(conflicts.length >= 9 && !conflicts.includes(item.id))
										}
										onChange={(event) => {
											setResult(null);
											setConflicts((values) =>
												event.target.checked
													? [...values, item.id]
													: values.filter((value) => value !== item.id),
											);
										}}
									/>{" "}
									{item.summary}
								</label>
							</p>
						))}
				</details>
			)}
			<div className="button-pair">
				{direct ? (
					<button
						type="button"
						className="button primary"
						disabled={!conversation && (!calendar || pending || speaking)}
						onClick={() => {
							if (conversation) stopConversation();
							else {
								conversationActive.current = true;
								setConversation(true);
								recordBrowser();
							}
						}}
					>
						<Icon name="mic" />{" "}
						{conversation
							? "Termina conversazione"
							: result?.context
								? "Rispondi"
								: "Parla"}
					</button>
				) : recording ? (
					<>
						<button
							type="button"
							className="button primary"
							onClick={() => recorder.current?.stop()}
						>
							Termina registrazione
						</button>
						<button
							type="button"
							className="button subtle"
							onClick={() => {
								recorder.current?.cancel();
								recorder.current = null;
								setRecording(false);
							}}
						>
							Annulla registrazione
						</button>
					</>
				) : (
					<button
						type="button"
						className="button primary"
						disabled={pending}
						onClick={record}
					>
						<Icon name="mic" /> Registra
					</button>
				)}
				{audio && (
					<>
						<button
							type="button"
							className="button subtle"
							disabled={!enabled || pending}
							onClick={transcribe}
						>
							Trascrivi
						</button>
						<button
							type="button"
							className="button subtle"
							disabled={pending}
							onClick={() => setAudio(null)}
						>
							Scarta audio
						</button>
					</>
				)}
			</div>
			{direct && recording && <p role="status">Ti ascolto…</p>}
			{!direct && recording && (
				<p role="status">Microfono attivo. Limite di 60 secondi.</p>
			)}
			{duration !== null && (
				<p role="status">
					Registrazione pronta ·{" "}
					{duration.toLocaleString("it-IT", { maximumFractionDigits: 1 })} s
				</p>
			)}
			<details open={direct ? undefined : true}>
				<summary>Scrivi una richiesta</summary>
				<form className="real-calendar-form" onSubmit={submit}>
					<label>
						Scrivi o correggi la richiesta{" "}
						<textarea
							rows={3}
							maxLength={1000}
							value={text}
							onChange={(event) => setText(event.target.value)}
						/>
					</label>
					<button
						className="button primary"
						type="submit"
						disabled={
							!enabled || pending || recording || !calendar || !text.trim()
						}
					>
						Invia richiesta
					</button>
				</form>
			</details>
			{result && (
				<section aria-live="polite">
					<p>{result.message}</p>
					{result.eventUrl && (
						<a
							className="text-link"
							href={result.eventUrl}
							target="_blank"
							rel="noreferrer"
						>
							Apri l’appuntamento in Google Calendar
						</a>
					)}
					{result.entries?.length ? (
						<ul className="real-events">
							{result.entries.map((entry) => (
								<li key={entry.id}>{entry.label}</li>
							))}
						</ul>
					) : null}
					{result.alternatives?.length ? (
						<div className="button-pair">
							{result.alternatives.map((option, index) => (
								<button
									key={option}
									type="button"
									disabled={pending || recording}
									className="button subtle"
									onClick={() =>
										send({
											operation: "choose",
											context: result.context,
											option: index + 1,
										})
									}
								>
									{option}
								</button>
							))}
						</div>
					) : null}
					{result.confirm && (
						<div className="button-pair">
							<button
								className="button primary"
								type="button"
								disabled={pending || recording}
								onClick={() =>
									send({
										operation: "confirm",
										context: result.context,
										confirmed: true,
									})
								}
							>
								Conferma operazione
							</button>
							<button
								className="button subtle"
								type="button"
								disabled={pending || recording}
								onClick={() => setResult(null)}
							>
								Annulla
							</button>
						</div>
					)}
				</section>
			)}
		</section>
	);
}
