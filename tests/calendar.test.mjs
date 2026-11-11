import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import {
	busySpan,
	checkAvailability,
	localInstant,
	occurrences,
	zoned,
} from "../src/calendar/availability.ts";
import { parseCommand } from "../src/calendar/contracts.ts";
import { seal, unseal } from "../src/calendar/crypto.ts";

const monday = "2027-02-01";
const preferences = {
	work_days: [1, 2, 3, 4, 5],
	work_start: "09:00:00",
	work_end: "18:00:00",
	lunch_break: true,
	buffer_minutes: 15,
};
const draft = {
	title: "Appuntamento di prova",
	start: localInstant(monday, "09:15"),
	end: localInstant(monday, "09:45"),
};
const now = Date.parse(localInstant(monday, "08:00"));

test("rifiuta scritture senza conferma, etag jolly e percorsi estranei", () => {
	const input = {
		operation: "delete",
		calendar: "secondario",
		event: "abc_123",
		etag: '"42"',
	};
	assert.equal(parseCommand(input), null);
	assert.equal(parseCommand({ ...input, confirmed: true, event: ".." }), null);
	assert.equal(parseCommand({ ...input, confirmed: true, etag: "*" }), null);
	assert.deepEqual(parseCommand({ ...input, confirmed: true }), {
		...input,
		confirmed: true,
	});
	const read = parseCommand({
		operation: "availability",
		calendar: "secondario",
		conflicts: ["altro", "altro"],
		draft,
	});
	assert.deepEqual(read.conflicts, ["secondario", "altro"]);
	assert.equal(
		parseCommand({
			operation: "create",
			calendar: "secondario",
			conflicts: [],
			draft,
			confirmed: true,
		}),
		null,
	);
});

test("esclude sovrapposizioni, margini e pause e propone tre alternative selezionabili", () => {
	const busy = [
		{
			start: localInstant(monday, "09:00"),
			end: localInstant(monday, "09:30"),
		},
		{
			start: localInstant(monday, "10:20"),
			end: localInstant(monday, "11:50"),
		},
	];
	const result = checkAvailability(draft, busy, preferences, now);
	assert.equal(result.available, false);
	assert.deepEqual(
		result.alternatives.map((slot) =>
			zoned(slot.start).toPlainTime().toString(),
		),
		["12:15:00", "12:30:00", "14:00:00"],
	);
	for (const slot of result.alternatives)
		assert.equal(
			checkAvailability({ ...draft, ...slot }, busy, preferences, now)
				.available,
			true,
		);
	assert.equal(
		checkAvailability(
			{ ...draft, ...result.alternatives[0] },
			[...busy, result.alternatives[0]],
			preferences,
			now,
		).available,
		false,
	);
});

test("considera eventi di intera giornata, ricorrenze e transizioni di fuso", () => {
	const fullDay = busySpan(
		{ start: { date: monday }, end: { date: "2027-02-02" } },
		"Europe/Rome",
	);
	assert.equal(fullDay.start, localInstant(monday));
	assert.equal(
		checkAvailability(draft, [fullDay], preferences, now).available,
		false,
	);
	assert.equal(busySpan({ transparency: "transparent" }), null);
	assert.equal(busySpan({ status: "cancelled" }), null);
	const weekly = { ...draft, recurrence: { frequency: "WEEKLY", count: 2 } };
	assert.equal(
		checkAvailability(weekly, [occurrences(weekly)[1]], preferences, now)
			.available,
		false,
	);
	const dates = occurrences({
		title: "Cambio ora",
		start: localInstant("2027-03-22", "09:00"),
		end: localInstant("2027-03-22", "09:30"),
		recurrence: { frequency: "WEEKLY", count: 2 },
	});
	assert.deepEqual(
		dates.map((slot) => slot.start),
		["2027-03-22T08:00:00Z", "2027-03-29T07:00:00Z"],
	);
	assert.throws(() => localInstant("2027-03-28", "02:30"), RangeError);
});

test("la cifratura autentica il contenuto e lega i token al titolare", () => {
	const key = randomBytes(32);
	const original = { access: "accesso-di-prova", refresh: "rinnovo-di-prova" };
	const encrypted = seal(original, key, "account-1");
	assert.ok(!encrypted.includes(original.refresh));
	assert.deepEqual(unseal(encrypted, key, "account-1"), original);
	assert.throws(() => unseal(encrypted, key, "account-2"));
	assert.throws(() => unseal(encrypted, randomBytes(32), "account-1"));
	const damaged = Buffer.from(encrypted, "base64url");
	damaged[14] ^= 1;
	assert.throws(() => unseal(damaged.toString("base64url"), key, "account-1"));
});
