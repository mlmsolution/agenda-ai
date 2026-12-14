export const zone = "Europe/Rome";
export const calendarApi = "/api/agenda/calendario";

export type Span = { start: string; end: string };
export type CalendarInfo = {
	id: string;
	summary: string;
	primary?: boolean;
	timeZone?: string;
};
export type EventPoint = {
	date?: string;
	dateTime?: string;
	timeZone?: string;
};
export type CalendarEvent = {
	id: string;
	htmlLink?: string;
	summary?: string;
	start: EventPoint;
	end: EventPoint;
	recurringEventId?: string;
	recurrence?: string[];
	etag?: string;
	status?: string;
	transparency?: string;
	attendees?: { self?: boolean; responseStatus?: string }[];
	organizer?: { self?: boolean };
	eventType?: string;
	extendedProperties?: { private?: { agendaRequest?: string } };
};

export type Draft = Span & {
	title: string;
	recurrence?: { frequency: "DAILY" | "WEEKLY"; count: number };
};

export type CalendarCommand =
	| ({ operation: "events"; calendar: string } & Span)
	| {
			operation: "availability";
			calendar: string;
			conflicts: string[];
			draft: Draft;
	  }
	| {
			operation: "create";
			calendar: string;
			conflicts: string[];
			draft: Draft;
			requestId: string;
			confirmed: true;
	  }
	| {
			operation: "update";
			calendar: string;
			conflicts: string[];
			draft: Draft;
			event: string;
			etag: string;
			confirmed: true;
	  }
	| {
			operation: "delete";
			calendar: string;
			event: string;
			etag: string;
			confirmed: true;
	  };

const instant =
	/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const id = (value: unknown): value is string =>
	typeof value === "string" &&
	value.length > 0 &&
	value.length <= 512 &&
	!/\p{Cc}/u.test(value);

const eventId = (value: unknown): value is string =>
	id(value) && /^[A-Za-z0-9_-]+$/.test(value);
const versionTag = (value: unknown): value is string =>
	id(value) && /^"[^"]+"$/.test(value);

function span(value: Record<string, unknown>, maxHours: number): Span | null {
	const { start, end } = value;
	if (
		typeof start !== "string" ||
		typeof end !== "string" ||
		!instant.test(start) ||
		!instant.test(end)
	)
		return null;
	const duration = Date.parse(end) - Date.parse(start);
	if (!(duration > 0 && duration <= maxHours * 3_600_000)) return null;
	return {
		start: new Date(start).toISOString(),
		end: new Date(end).toISOString(),
	};
}

export function parseCommand(raw: unknown): CalendarCommand | null {
	if (!raw || typeof raw !== "object") return null;
	const input = raw as Record<string, unknown>;
	const { operation, calendar, event, etag, confirmed, conflicts, requestId } =
		input;
	if (!id(calendar)) return null;
	if (operation === "events") {
		const range = span(input, 24 * 42 + 1);
		return range && { operation, calendar, ...range };
	}
	if (operation === "delete")
		return eventId(event) && versionTag(etag) && confirmed === true
			? { operation, calendar, event, etag, confirmed }
			: null;
	if (
		!Array.isArray(conflicts) ||
		conflicts.length > 10 ||
		!conflicts.every(id) ||
		!input.draft ||
		typeof input.draft !== "object"
	)
		return null;
	const rawDraft = input.draft as Record<string, unknown>;
	const range = span(rawDraft, 24);
	const title = typeof rawDraft.title === "string" ? rawDraft.title.trim() : "";
	if (!range || !title || title.length > 200) return null;
	const draft: Draft = { ...range, title };
	if (rawDraft.recurrence !== undefined) {
		if (
			!rawDraft.recurrence ||
			typeof rawDraft.recurrence !== "object" ||
			operation === "update"
		)
			return null;
		const { frequency, count } = rawDraft.recurrence as Record<string, unknown>;
		if (
			(frequency !== "DAILY" && frequency !== "WEEKLY") ||
			typeof count !== "number" ||
			!Number.isInteger(count) ||
			count < 2 ||
			count > 12
		)
			return null;
		draft.recurrence = { frequency, count };
	}
	const selected = [...new Set([calendar, ...conflicts])];
	if (operation === "availability")
		return { operation, calendar, conflicts: selected, draft };
	if (confirmed !== true) return null;
	if (
		operation === "create" &&
		typeof requestId === "string" &&
		/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId)
	) {
		return {
			operation,
			calendar,
			conflicts: selected,
			draft,
			requestId,
			confirmed,
		};
	}
	if (operation === "update" && eventId(event) && versionTag(etag))
		return {
			operation,
			calendar,
			conflicts: selected,
			draft,
			event,
			etag,
			confirmed,
		};
	return null;
}
