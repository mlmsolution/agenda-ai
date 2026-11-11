import { Temporal } from "@js-temporal/polyfill";
import type { Preferences } from "../account/preferences.ts";
import {
	type CalendarEvent,
	type Draft,
	type EventPoint,
	type Span,
	zone,
} from "./contracts.ts";

export const zoned = (iso: string, timeZone = zone) =>
	Temporal.Instant.from(iso).toZonedDateTimeISO(timeZone);

export function localInstant(day: string, time = "00:00", timeZone = zone) {
	return Temporal.PlainDateTime.from(`${day}T${time}`)
		.toZonedDateTime(timeZone, { disambiguation: "reject" })
		.toInstant()
		.toString();
}

export function eventInstant(point: EventPoint, timeZone = zone) {
	if (point.dateTime) {
		if (/(?:Z|[+-]\d{2}:\d{2})$/.test(point.dateTime))
			return Temporal.Instant.from(point.dateTime).toString();
		return Temporal.PlainDateTime.from(point.dateTime)
			.toZonedDateTime(point.timeZone ?? timeZone)
			.toInstant()
			.toString();
	}
	if (!point.date) throw new Error("Data evento non valida.");
	return Temporal.PlainDate.from(point.date)
		.toZonedDateTime(point.timeZone ?? timeZone)
		.toInstant()
		.toString();
}

export function busySpan(event: CalendarEvent, timeZone?: string): Span | null {
	if (
		event.status === "cancelled" ||
		event.transparency === "transparent" ||
		event.attendees?.some(
			(person) => person.self && person.responseStatus === "declined",
		)
	)
		return null;
	return {
		start: eventInstant(event.start, timeZone),
		end: eventInstant(event.end, timeZone),
	};
}

export function occurrences(draft: Draft): Span[] {
	const start = zoned(draft.start);
	const end = zoned(draft.end);
	const interval = draft.recurrence?.frequency === "WEEKLY" ? 7 : 1;
	return Array.from({ length: draft.recurrence?.count ?? 1 }, (_, index) => ({
		start: start
			.add({ days: index * interval })
			.toInstant()
			.toString(),
		end: end
			.add({ days: index * interval })
			.toInstant()
			.toString(),
	}));
}

function fits(slot: Span, busy: Span[], preferences: Preferences) {
	const start = zoned(slot.start);
	const end = zoned(slot.end);
	const date = start.toPlainDate().toString();
	const startMs = start.epochMilliseconds;
	const endMs = end.epochMilliseconds;
	if (!preferences.work_days.includes(start.dayOfWeek % 7)) return false;
	if (
		startMs < Date.parse(localInstant(date, preferences.work_start)) ||
		endMs > Date.parse(localInstant(date, preferences.work_end))
	)
		return false;
	if (
		preferences.lunch_break &&
		startMs < Date.parse(localInstant(date, "14:00")) &&
		endMs > Date.parse(localInstant(date, "13:00"))
	)
		return false;
	const buffer = preferences.buffer_minutes * 60_000;
	return !busy.some(
		(entry) =>
			startMs < Date.parse(entry.end) + buffer &&
			endMs > Date.parse(entry.start) - buffer,
	);
}

export function candidateDays(draft: Draft, now = Date.now()) {
	const first = zoned(
		new Date(Math.max(Date.parse(draft.start), now)).toISOString(),
	).toPlainDate();
	return Array.from({ length: 8 }, (_, offset) => first.add({ days: offset }));
}

export function checkAvailability(
	draft: Draft,
	busy: Span[],
	preferences: Preferences,
	now = Date.now(),
) {
	const duration = Date.parse(draft.end) - Date.parse(draft.start);
	const available =
		Date.parse(draft.start) >= now &&
		occurrences(draft).every((slot) => fits(slot, busy, preferences));
	const alternatives: Span[] = [];
	if (!available) {
		for (const day of candidateDays(draft, now)) {
			const begin = Date.parse(
				localInstant(day.toString(), preferences.work_start),
			);
			const end = Date.parse(
				localInstant(day.toString(), preferences.work_end),
			);
			for (let start = begin; start + duration <= end; start += 15 * 60_000) {
				if (
					start < now ||
					start < Date.parse(draft.start) ||
					start === Date.parse(draft.start)
				)
					continue;
				const option = {
					start: new Date(start).toISOString(),
					end: new Date(start + duration).toISOString(),
				};
				if (
					occurrences({ ...draft, ...option }).every((slot) =>
						fits(slot, busy, preferences),
					)
				)
					alternatives.push(option);
				if (alternatives.length === 3) return { available, alternatives };
			}
		}
	}
	return { available, alternatives };
}
