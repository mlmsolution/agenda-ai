import "server-only";
import { directPreferences } from "@/assistant/direct-preferences";

import { createHash } from "node:crypto";
import type { Preferences } from "@/account/preferences";
import {
	busySpan,
	candidateDays,
	checkAvailability,
	localInstant,
	occurrences,
} from "./availability";
import {
	type CalendarCommand,
	type CalendarEvent,
	type CalendarInfo,
	type Draft,
	type Span,
	zone,
} from "./contracts";
import { CalendarError, googleCalendar, type CalendarOwner } from "./google";

type Google = Awaited<ReturnType<typeof googleCalendar>>;
const fieldList =
	"id,htmlLink,summary,start,end,recurringEventId,recurrence,etag,status,transparency,attendees(self,responseStatus),organizer(self),eventType,extendedProperties/private/agendaRequest";
const encoded = (value: string) => encodeURIComponent(value);
const eventPath = (calendar: string, event?: string) =>
	"/calendars/" +
	encoded(calendar) +
	"/events" +
	(event ? `/${encoded(event)}` : "");
const eventParams = `?fields=${encoded(fieldList)}`;
const writeParams = `?sendUpdates=none&fields=${encoded(fieldList)}`;

async function pages<T>(google: Google, path: string, query: URLSearchParams) {
	const items: T[] = [];
	for (let page = 0; page < 20; page++) {
		const result = await google<{ items?: T[]; nextPageToken?: string }>(
			`${path}?${query}`,
		);
		items.push(...(result.items ?? []));
		if (!result.nextPageToken) return items;
		query.set("pageToken", result.nextPageToken);
	}
	throw new CalendarError(
		503,
		"Troppi risultati per verificare l’intervallo. Riduci il periodo o i calendari selezionati.",
	);
}

export async function calendars(google: Google) {
	return pages<CalendarInfo>(
		google,
		"/users/me/calendarList",
		new URLSearchParams({
			minAccessRole: "owner",
			showHidden: "true",
			maxResults: "250",
			fields: "nextPageToken,items(id,summary,primary,timeZone)",
		}),
	);
}

function events(google: Google, calendar: string, range: Span) {
	return pages<CalendarEvent>(
		google,
		eventPath(calendar),
		new URLSearchParams({
			timeMin: range.start,
			timeMax: range.end,
			timeZone: zone,
			singleEvents: "true",
			orderBy: "startTime",
			maxResults: "1000",
			fields: `nextPageToken,items(${fieldList})`,
		}),
	);
}

function body(draft: Draft) {
	const points = {
		start: { dateTime: draft.start, timeZone: zone },
		end: { dateTime: draft.end, timeZone: zone },
	};
	const recurrence = draft.recurrence;
	return {
		...points,
		summary: draft.title,
		...(recurrence && {
			recurrence: [
				`RRULE:FREQ=${recurrence.frequency};COUNT=${recurrence.count}`,
			],
		}),
	};
}

async function availability(
	google: Google,
	selected: CalendarInfo[],
	draft: Draft,
	preferences: Preferences,
	excluded?: { calendar: string; event: string },
) {
	const now = Date.now();
	const days = candidateDays(draft, now);
	const last = localInstant(days[days.length - 1].add({ days: 2 }).toString());
	const options = occurrences({
		...draft,
		start: localInstant(days[0].toString()),
		end: last,
	});
	const requested = occurrences(draft);
	const earliest = Math.min(
		Date.parse(options[0].start),
		Date.parse(requested[0].start),
	);
	const latest = Math.max(
		Date.parse(options[options.length - 1].end),
		Date.parse(requested[requested.length - 1].end),
	);
	const buffer = preferences.buffer_minutes * 60_000;
	const range = {
		start: new Date(earliest - buffer).toISOString(),
		end: new Date(latest + buffer).toISOString(),
	};
	const busy = (
		await Promise.all(
			selected.map(async ({ id, timeZone }) => {
				const found = await events(google, id, range);
				return found.flatMap((entry) => {
					if (excluded?.calendar === id && excluded.event === entry.id)
						return [];
					const interval = busySpan(entry, timeZone);
					return interval ? [interval] : [];
				});
			}),
		)
	).flat();
	return checkAvailability(draft, busy, preferences, now);
}

function assertEditable(event: CalendarEvent) {
	if (
		event.attendees?.length ||
		event.organizer?.self === false ||
		(event.eventType && event.eventType !== "default")
	) {
		throw new CalendarError(
			403,
			"Per gestire appuntamenti con invitati o di tipo speciale, apri Google Calendar.",
		);
	}
	if (event.recurrence?.length)
		throw new CalendarError(
			422,
			"Apri una singola occorrenza per modificare o eliminare un evento ricorrente.",
		);
}

async function existing(google: Google, path: string) {
	try {
		return await google<CalendarEvent>(path + eventParams);
	} catch (error) {
		if (error instanceof CalendarError && error.status === 404) return null;
		throw error;
	}
}

export async function calendarCommand(
	owner: CalendarOwner,
	command: CalendarCommand,
) {
	const google = await googleCalendar(owner);
	const allowed = await calendars(google);
	if (!allowed.some((item) => item.id === command.calendar))
		throw new CalendarError(
			403,
			"Il calendario selezionato non appartiene all’account collegato.",
		);
	if (command.operation === "events") {
		return {
			events: (await events(google, command.calendar, command))
				.filter(
					(event) => event.status !== "cancelled" && event.start && event.end,
				)
				.map(
					({
						attendees,
						extendedProperties: _private,
						organizer,
						...event
					}) => ({
						...event,
						editable:
							!attendees?.length &&
							organizer?.self !== false &&
							(!event.eventType || event.eventType === "default"),
					}),
				),
		};
	}
	if (command.operation === "availability")
		return checked(owner, google, allowed, command);
	return serialized(owner.profile.id, () =>
		mutate(owner, google, allowed, command),
	);
}

async function checked(
	owner: CalendarOwner,
	google: Google,
	allowed: CalendarInfo[],
	command: Extract<CalendarCommand, { conflicts: string[] }>,
	excluded?: { calendar: string; event: string },
) {
	const selected = command.conflicts.map((id) =>
		allowed.find((item) => item.id === id),
	);
	if (selected.some((item) => !item))
		throw new CalendarError(
			403,
			"Uno dei calendari usati per i conflitti non appartiene all’account collegato.",
		);
	const { data } = owner.client
		? await owner.client
				.from("preferences")
				.select(
					"work_start,work_end,work_days,appointment_minutes,buffer_minutes,lunch_break,spoken_confirmation",
				)
				.eq("user_id", owner.profile.id)
				.single<Preferences>()
		: { data: directPreferences };
	if (!data)
		throw new CalendarError(
			503,
			"Impossibile verificare le preferenze di disponibilità.",
		);
	return availability(
		google,
		selected as CalendarInfo[],
		command.draft,
		data,
		excluded,
	);
}

type WriteCommand = Extract<CalendarCommand, { confirmed: true }>;

async function mutate(
	owner: CalendarOwner,
	google: Google,
	allowed: CalendarInfo[],
	command: WriteCommand,
) {
	const { calendar } = command;
	const calendarName = allowed.find((item) => item.id === calendar)?.summary;
	const receiptFor = (event: CalendarEvent) => {
		if (!event?.id || event.status === "cancelled") {
			throw new CalendarError(
				502,
				"Google Calendar non ha restituito un evento salvato. Controlla il calendario prima di riprovare.",
			);
		}
		return { saved: true as const, calendarName, eventUrl: event.htmlLink };
	};
	if (command.operation === "create") {
		const id = createHash("sha256")
			.update(JSON.stringify([owner.profile.id, command.requestId]))
			.digest("hex");
		const fingerprint = createHash("sha256")
			.update(JSON.stringify([calendar, command.draft]))
			.digest("hex");
		const path = eventPath(calendar, id);
		const repeated = (event: CalendarEvent | null) => {
			if (
				!event ||
				event.status === "cancelled" ||
				event.extendedProperties?.private?.agendaRequest !== fingerprint
			) {
				throw new CalendarError(
					409,
					"La richiesta è già stata usata. Aggiorna il calendario prima di riprovare.",
				);
			}
			return receiptFor(event);
		};
		const previous = await existing(google, path);
		if (previous) return repeated(previous);
		const result = await checked(owner, google, allowed, command);
		if (!result.available) return { saved: false, ...result };
		if (owner.client) {
			const { error: reserved } = await owner.client
				.from("calendar_requests")
				.upsert(
					{
						user_id: owner.profile.id,
						request_id: command.requestId,
						fingerprint,
					},
					{ onConflict: "user_id,request_id", ignoreDuplicates: true },
				);
			if (reserved)
				throw new CalendarError(
					503,
					"Impossibile registrare la richiesta di salvataggio.",
				);
			const receipt = await owner.client
				.from("calendar_requests")
				.select("fingerprint")
				.eq("user_id", owner.profile.id)
				.eq("request_id", command.requestId)
				.single<{ fingerprint: string }>();
			if (!receipt.data)
				throw new CalendarError(
					503,
					"Impossibile verificare la richiesta di salvataggio.",
				);
			if (receipt.data.fingerprint !== fingerprint)
				throw new CalendarError(
					409,
					"La richiesta è già stata usata con dati diversi. Apri un nuovo appuntamento.",
				);
		}
		try {
			const created = await google<CalendarEvent>(
				eventPath(calendar) + writeParams,
				{
					method: "POST",
					body: JSON.stringify({
						...body(command.draft),
						id,
						extendedProperties: { private: { agendaRequest: fingerprint } },
					}),
				},
			);
			if (created?.id !== id) {
				throw new CalendarError(
					502,
					"Google Calendar non ha confermato l’identificativo dell’appuntamento. Controlla il calendario prima di riprovare.",
				);
			}
			return receiptFor(created);
		} catch (error) {
			if (error instanceof CalendarError && error.status === 409)
				return repeated(await existing(google, path));
			throw error;
		}
	}
	const path = eventPath(calendar, command.event);
	const current = await google<CalendarEvent>(path + eventParams);
	if (current.etag !== command.etag)
		throw new CalendarError(
			412,
			"L’appuntamento è cambiato. Aggiorna il calendario.",
		);
	assertEditable(current);
	const headers = { "If-Match": command.etag };
	if (command.operation === "delete") {
		await google(`${path}?sendUpdates=none`, { method: "DELETE", headers });
		return { saved: true };
	}
	if (current.start.date)
		throw new CalendarError(
			422,
			"Modifica gli eventi di intera giornata direttamente in Google Calendar.",
		);
	const result = await checked(owner, google, allowed, command, command);
	if (!result.available) return { saved: false, ...result };
	const updated = await google<CalendarEvent>(path + writeParams, {
		method: "PATCH",
		headers,
		body: JSON.stringify(body(command.draft)),
	});
	return receiptFor(updated);
}

const queues = new Map<string, Promise<void>>();

async function serialized<T>(user: string, operation: () => Promise<T>) {
	const previous = queues.get(user) ?? Promise.resolve();
	const next = previous.then(operation);
	const released = next.then(
		() => undefined,
		() => undefined,
	);
	queues.set(user, released);
	try {
		return await next;
	} finally {
		if (queues.get(user) === released) queues.delete(user);
	}
}
