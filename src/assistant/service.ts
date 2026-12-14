import "server-only";
import { localAnswer, localIntent, localTime } from "./local-intent";
import { directPreferences } from "./direct-preferences";
import { randomUUID } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { eventInstant, localInstant, zoned } from "@/calendar/availability";
import {
	type CalendarCommand,
	type Draft,
	parseCommand,
	type Span,
	zone,
} from "@/calendar/contracts";
import { seal, unseal } from "@/calendar/crypto";
import {
	CalendarError,
	googleCalendar,
	googleConfig,
	type CalendarOwner,
} from "@/calendar/google";
import { calendarCommand, calendars } from "@/calendar/service";
import { type Intent, uniqueEvent } from "./intent";
import { interpret } from "./openai";
import { reserve } from "./usage";

type Mutation = Extract<CalendarCommand, { confirmed: true }>;
type DraftMutation = Exclude<Mutation, { operation: "delete" }>;
type Context =
	| { mode: "confirm"; command: Mutation; id: string; label: string }
	| { mode: "options"; command: DraftMutation; slots: Span[] }
	| { mode: "clarify"; previous: string; calendar: string; intent?: Intent };

const dateFormat = new Intl.DateTimeFormat("it-IT", {
	timeZone: zone,
	dateStyle: "medium",
	timeStyle: "short",
});
const format = (instant: string) => dateFormat.format(new Date(instant));
const advice = (message: string) => ({ message });

function sign(owner: CalendarOwner, value: Context) {
	return seal(
		{ value, expiry: Date.now() + 10 * 60_000 },
		googleConfig().key,
		`agenda-assistant:${owner.profile.id}`,
	);
}

function context(owner: CalendarOwner, token: string) {
	try {
		const { value, expiry } = unseal<{ value: Context; expiry: number }>(
			token,
			googleConfig().key,
			`agenda-assistant:${owner.profile.id}`,
		);
		if (expiry > Date.now()) return value;
	} catch {
		// I riferimenti scaduti o di un altro account non sono utilizzabili.
	}
	throw new CalendarError(
		409,
		"La proposta è scaduta. Formula di nuovo la richiesta.",
	);
}

async function execute(owner: CalendarOwner, input: CalendarCommand) {
	const command = parseCommand(input);
	if (!command)
		throw new CalendarError(422, "Controlla le date e il calendario scelto.");
	return calendarCommand(owner, command);
}

function confirmation(
	owner: CalendarOwner,
	command: Mutation,
	label: string,
	detail?: string,
) {
	if (!owner.client && command.operation !== "delete") {
		return completeMutation(owner, command);
	}
	return {
		message: detail ?? label,
		confirm: true,
		context: sign(owner, { mode: "confirm", command, label, id: randomUUID() }),
	};
}

function proposals(
	owner: CalendarOwner,
	command: DraftMutation,
	slots: Span[],
) {
	if (!slots.length)
		return advice(
			"L’orario non è disponibile e non ho trovato alternative. Indica un altro giorno o orario.",
		);
	const alternatives = slots.map((slot) => format(slot.start));
	return {
		message: `L’orario non è disponibile. Posso proporti ${alternatives.join(", oppure ")}.`,
		alternatives,
		context: sign(owner, { mode: "options", command, slots }),
	};
}

function safeInstant(day: string, time = "00:00") {
	try {
		return localInstant(day, time);
	} catch {
		throw new CalendarError(
			422,
			"La data o l’ora è ambigua o non valida. Specifica un altro orario.",
		);
	}
}

function period(day: string, lastDay = day): Span {
	const start = safeInstant(day);
	safeInstant(lastDay);
	return {
		start,
		end: safeInstant(
			Temporal.PlainDate.from(lastDay).add({ days: 1 }).toString(),
		),
	};
}

async function read(owner: CalendarOwner, calendar: string, dates: Span) {
	const result = await execute(owner, {
		operation: "events",
		calendar,
		...dates,
	});
	if (!("events" in result) || !result.events)
		throw new CalendarError(503, "Non riesco a leggere gli appuntamenti.");
	return result.events;
}

async function propose(owner: CalendarOwner, command: DraftMutation) {
	const result = await execute(owner, {
		...command,
		operation: "availability",
	});
	return "available" in result && result.available
		? confirmation(
				owner,
				command,
				`Confermi «${command.draft.title}» il ${format(command.draft.start)}?`,
				`«${command.draft.title}» da ${format(command.draft.start)} a ${format(command.draft.end)}. Conferma per salvare.`,
			)
		: proposals(
				owner,
				command,
				"alternatives" in result ? (result.alternatives ?? []) : [],
			);
}

async function defaultDuration(owner: CalendarOwner) {
	if (!owner.client) return directPreferences.appointment_minutes;
	const { data } = await owner.client
		.from("preferences")
		.select("appointment_minutes")
		.eq("user_id", owner.profile.id)
		.single<{ appointment_minutes: number }>();
	if (!data)
		throw new CalendarError(503, "Non riesco a leggere la durata predefinita.");
	return data.appointment_minutes;
}

async function fromIntent(
	owner: CalendarOwner,
	calendar: string,
	conflicts: string[],
	id: string,
	text: string,
	intent: Intent,
) {
	const clarify = (message: string) => ({
		message,
		context: sign(owner, {
			mode: "clarify",
			previous: text.slice(0, 1000),
			calendar,
			intent: owner.client ? undefined : intent,
		}),
	});
	const { action, day, time, title } = intent;
	if (action === "clarify")
		return clarify(
			"Puoi dire, per esempio, «Mostra gli appuntamenti di domani» oppure «Fissa visita domani alle 16».",
		);
	if (!day)
		return clarify("Indica la data e, se serve, l’orario dell’appuntamento.");
	if (action === "list") {
		const events = await read(
			owner,
			calendar,
			period(day, intent.lastDay ?? day),
		);
		const entries = events.slice(0, 12).map((item) => ({
			id: item.id,
			label: `${item.summary || "Appuntamento senza titolo"} · ${item.start.date ? `${item.start.date}, intera giornata` : format(eventInstant(item.start))}`,
		}));
		return {
			message: entries.length
				? `Appuntamenti trovati: ${events.length}.`
				: "Non ci sono appuntamenti nel periodo richiesto.",
			entries,
		};
	}
	if (action === "availability" || action === "create") {
		if (!time) return clarify("A che ora?");
		if (action === "create" && !title)
			return clarify("Che titolo vuoi dare all’appuntamento?");
		const start = safeInstant(day, time);
		const minutes = intent.minutes ?? (await defaultDuration(owner));
		const draft: Draft = {
			title: title ?? "Disponibilità",
			start,
			end: new Date(Date.parse(start) + minutes * 60_000).toISOString(),
		};
		if (action === "create")
			return propose(owner, {
				operation: "create",
				calendar,
				conflicts,
				draft,
				requestId: id,
				confirmed: true,
			});
		const result = await execute(owner, {
			operation: "availability",
			calendar,
			conflicts,
			draft,
		});
		if ("available" in result && result.available)
			return advice(
				`L’orario del ${format(start)} è disponibile per ${minutes} minuti.`,
			);
		const options =
			"alternatives" in result
				? result.alternatives?.map((slot) => format(slot.start))
				: undefined;
		return options?.length
			? advice(
					`L’orario non è disponibile. Puoi scegliere ${options.join(", oppure ")}.`,
				)
			: advice("Non ho trovato orari disponibili per questa richiesta.");
	}
	if (action !== "move" && action !== "delete")
		return clarify(
			"Puoi consultare, fissare, spostare o eliminare un appuntamento. Specifica cosa vuoi fare.",
		);
	if (!title && !time)
		return clarify("Indica il titolo o l’orario dell’appuntamento esistente.");
	const events = await read(owner, calendar, period(day));
	const selected = uniqueEvent(
		events,
		title,
		(item) =>
			!time ||
			Boolean(
				item.start.dateTime &&
					zoned(eventInstant(item.start))
						.toPlainTime()
						.toString({ smallestUnit: "minute" }) === time,
			),
	);
	if (!selected)
		return clarify(
			"Non ho individuato un solo appuntamento. Specifica il titolo esatto e l’orario di inizio.",
		);
	if (!selected.editable || !selected.etag)
		return advice("Per modificare questo evento, apri Google Calendar.");
	const event = selected.id;
	const etag = selected.etag;
	const eventTitle = selected.summary || "Appuntamento senza titolo";
	const original = selected.start.date
		? `${selected.start.date}, intera giornata`
		: format(eventInstant(selected.start));
	if (action === "delete")
		return confirmation(
			owner,
			{ operation: "delete", calendar, event, etag, confirmed: true },
			`Eliminare «${eventTitle}» del ${original}?`,
		);
	if (!intent.targetDay || !intent.targetTime)
		return clarify("Indica il nuovo giorno e orario.");
	if (selected.start.date)
		return advice(
			"Per spostare un evento di intera giornata, apri Google Calendar.",
		);
	const start = safeInstant(intent.targetDay, intent.targetTime);
	const duration = intent.minutes
		? intent.minutes * 60_000
		: Date.parse(eventInstant(selected.end)) -
			Date.parse(eventInstant(selected.start));
	const draft = {
		title: eventTitle,
		start,
		end: new Date(Date.parse(start) + duration).toISOString(),
	};
	return confirmation(
		owner,
		{
			operation: "update",
			calendar,
			conflicts,
			event,
			etag,
			draft,
			confirmed: true,
		},
		`Spostare «${eventTitle}» dal ${original} al ${format(start)}?`,
	);
}

export async function handleIntent(
	owner: CalendarOwner,
	input: {
		id: string;
		text: string;
		calendar: string;
		conflicts: string[];
		token?: string;
	},
) {
	const previous = input.token ? context(owner, input.token) : null;
	const allowed = await calendars(await googleCalendar(owner));
	const selected = new Set([input.calendar, ...input.conflicts]);
	if ([...selected].some((id) => !allowed.some((item) => item.id === id))) {
		throw new CalendarError(403, "Seleziona solo calendari del tuo account.");
	}
	if (
		previous?.mode === "options" &&
		previous.command.calendar !== input.calendar
	)
		throw new CalendarError(
			409,
			"Il calendario è cambiato. Formula di nuovo la richiesta.",
		);
	const options =
		previous?.mode === "options"
			? previous.slots.map(
					(slot, index) => `${index + 1}. ${format(slot.start)}`,
				)
			: [];
	const request =
		previous?.mode === "clarify" && previous.calendar === input.calendar
			? `Richiesta precedente: ${previous.previous}\nPrecisazione: ${input.text}`
			: input.text;
	const today = Temporal.Now.plainDateISO(zone).toString();
	if (!owner.client && previous?.mode === "confirm") {
		const answer = localAnswer(input.text);
		if (answer === "confirm") return confirmIntent(owner, input.token ?? "");
		if (answer === "cancel") return advice("Operazione annullata.");
		const time = localTime(input.text);
		if (
			time &&
			/^(?:no[, ]+)?(?:alle|all['’]|ore)\b/iu.test(input.text.trim()) &&
			previous.command.operation !== "delete"
		) {
			const command = previous.command;
			const start = safeInstant(
				zoned(command.draft.start).toPlainDate().toString(),
				time,
			);
			const duration =
				Date.parse(command.draft.end) - Date.parse(command.draft.start);
			const updated = {
				...command,
				draft: {
					...command.draft,
					start,
					end: new Date(Date.parse(start) + duration).toISOString(),
				},
			};
			return updated.operation === "create"
				? propose(owner, updated)
				: confirmation(
						owner,
						updated,
						`Spostare «${updated.draft.title}» al ${format(start)}?`,
					);
		}
	}
	if (!owner.client && previous?.mode === "options") {
		const time = localTime(input.text);
		const ordinal =
			/^(?:va bene |scelgo |prendo )?(?:la |il )?(prima|seconda|terza|primo|secondo|terzo|uno|due|tre|1|2|3)[.!]?$/iu
				.exec(input.text.trim())?.[1]
				?.toLowerCase();
		const index = ordinal
			? [
					"prima primo uno 1",
					"seconda secondo due 2",
					"terza terzo tre 3",
				].findIndex((item) => item.split(" ").includes(ordinal))
			: -1;
		const matches = time
			? previous.slots.filter(
					(slot) =>
						zoned(slot.start)
							.toPlainTime()
							.toString({ smallestUnit: "minute" }) === time,
				)
			: [];
		if (previous.slots[index])
			return chooseSlot(owner, previous, previous.slots[index]);
		if (matches.length === 1) return chooseSlot(owner, previous, matches[0]);
	}
	let local = localIntent(input.text, today);
	if (
		!owner.client &&
		previous?.mode === "clarify" &&
		previous.calendar === input.calendar &&
		local.action === "clarify"
	) {
		const earlier = previous.intent ?? localIntent(previous.previous, today);
		local = {
			...earlier,
			day: local.day ?? earlier.day,
			time: local.time ?? earlier.time,
			title:
				earlier.title ??
				(earlier.action === "create" && !local.day && !local.time
					? input.text.trim().slice(0, 200)
					: null),
		};
	}
	const intent = !owner.client
		? local
		: await interpret(
				owner.profile.id,
				input.id,
				request.slice(0, 2048),
				today,
				options,
			);
	if (
		previous?.mode === "options" &&
		(intent.action === "choose" || intent.action === "clarify")
	) {
		const slot = intent.option ? previous.slots[intent.option - 1] : undefined;
		if (!slot || intent.action !== "choose")
			return {
				message: "Indica un solo orario fra le alternative.",
				alternatives: previous.slots.map((item) => format(item.start)),
				context: input.token,
			};
		return chooseSlot(owner, previous, slot);
	}
	return fromIntent(
		owner,
		input.calendar,
		input.conflicts,
		input.id,
		input.text,
		intent,
	);
}

function chooseSlot(
	owner: CalendarOwner,
	previous: Extract<Context, { mode: "options" }>,
	slot: Span,
) {
	const command = {
		...previous.command,
		draft: { ...previous.command.draft, ...slot },
	};
	return command.operation === "create"
		? propose(owner, command)
		: confirmation(
				owner,
				command,
				`Spostare «${command.draft.title}» al ${format(slot.start)}?`,
			);
}

export async function selectAlternative(
	owner: CalendarOwner,
	token: string,
	option: number,
) {
	const previous = context(owner, token);
	if (previous.mode !== "options" || !previous.slots[option - 1])
		throw new CalendarError(422, "Seleziona un’alternativa valida.");
	return chooseSlot(owner, previous, previous.slots[option - 1]);
}

export async function confirmIntent(owner: CalendarOwner, token: string) {
	const previous = context(owner, token);
	if (previous.mode !== "confirm")
		throw new CalendarError(409, "Non c’è un’operazione da confermare.");
	if (owner.client) await reserve(owner.profile.id, previous.id, "confirm", 0);
	return completeMutation(owner, previous.command);
}

async function completeMutation(owner: CalendarOwner, command: Mutation) {
	const result = await execute(owner, command);
	if ("saved" in result && result.saved) {
		if (command.operation === "delete")
			return advice("Appuntamento eliminato.");
		const name = "calendarName" in result ? result.calendarName : undefined;
		const link = "eventUrl" in result ? result.eventUrl : undefined;
		const eventUrl =
			typeof link === "string" &&
			URL.canParse(link) &&
			new URL(link).origin === "https://calendar.google.com"
				? link
				: undefined;
		return {
			message: `«${command.draft.title}» ${command.operation === "update" ? "spostato" : "creato"}${name ? ` su «${name}»` : ""} per il ${format(command.draft.start)}.`,
			eventUrl,
		};
	}
	if (command.operation !== "delete")
		return proposals(
			owner,
			command,
			"alternatives" in result ? (result.alternatives ?? []) : [],
		);
	throw new CalendarError(409, "L’operazione non è stata completata.");
}
