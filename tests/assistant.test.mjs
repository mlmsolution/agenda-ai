import assert from "node:assert/strict";
import test from "node:test";
import { encodeWav, wavDuration, wavLimit } from "../src/assistant/audio.ts";
import { parseIntent, uniqueEvent } from "../src/assistant/intent.ts";

test("codifica input del microfono e valida sul server il limite di 60 secondi", () => {
	const wave = new Uint8Array(encodeWav(new Float32Array(44_100 * 61), 44_100));
	assert.equal(wave.length, wavLimit);
	assert.equal(wavDuration(wave), 60);
	assert.equal(wavDuration(new Uint8Array(wavLimit + 2)), null);
	const corrupt = wave.slice();
	new DataView(corrupt.buffer).setUint32(24, 8000, true);
	assert.equal(wavDuration(corrupt), null);
	const short = new Uint8Array(
		encodeWav(Float32Array.from([-1, -1, -1, 0, 0, 0, 1, 1, 1]), 48000),
	);
	assert.deepEqual(
		Array.from(new Int16Array(short.buffer, 44)),
		[-32768, 0, 32767],
	);
});

test("limita le intenzioni e richiede una corrispondenza univoca per gli eventi", () => {
	const choice = {
		action: "choose",
		title: null,
		day: null,
		lastDay: null,
		time: null,
		targetDay: null,
		targetTime: null,
		minutes: null,
		option: 2,
	};
	assert.deepEqual(parseIntent(choice), choice);
	assert.equal(parseIntent({ ...choice, option: 4 }), null);
	assert.equal(parseIntent({ ...choice, action: "confirm" }), null);
	assert.equal(parseIntent({ ...choice, time: "25:00" }), null);
	const events = [
		{ summary: "Incontro", time: "15:00" },
		{ summary: "Incontro", time: "16:00" },
	];
	assert.equal(
		uniqueEvent(events, "Incontro", () => true),
		null,
	);
	assert.equal(
		uniqueEvent(events, "INCONTRO", (event) => event.time === "16:00"),
		events[1],
	);
});

import { localAnswer, localIntent } from "../src/assistant/local-intent.ts";

test("legge la data italiana e il titolo anche quando il nome segue l’orario", () => {
	const today = "2026-11-16";
	const intent = localIntent(
		"fissa appuntamento alle 16 con pippo il 16/11/2026",
		today,
	);
	assert.deepEqual(
		[intent.action, intent.day, intent.time, intent.title],
		["create", "2026-11-16", "16:00", "Appuntamento con pippo"],
	);
	assert.equal(
		localIntent("Fissa visita il 7/1/2027 alle 16", today).title,
		"visita",
	);
	assert.equal(
		localIntent("Fissa visita il 31/02/2027 alle 16", today).day,
		null,
	);
});

test("accetta la data per esteso e il refuso nel comando di creazione", () => {
	for (const [phrase, time] of [
		["fissa appuntmaneto con michele il 16 novembre 2026 alle 16", "16:00"],
		["crea appuntamento con michele il 16/11/2026 alle 15", "15:00"],
	]) {
		const intent = localIntent(phrase, "2026-11-16");
		assert.deepEqual(
			[intent.action, intent.day, intent.time, intent.title],
			["create", "2026-11-16", time, "Appuntamento con michele"],
		);
	}
	assert.equal(
		localIntent("Fissa visita il 31 novembre 2026 alle 16", "2026-11-16").day,
		null,
	);
});

test("interpreta richieste italiane e riconosce solo conferme esplicite", () => {
	const today = "2026-11-16";
	const create = localIntent(
		"Fissami un appuntamento per visita domani alle sedici e mezza per 45 minuti",
		today,
	);
	assert.deepEqual(
		[create.action, create.title, create.day, create.time, create.minutes],
		["create", "visita", "2026-11-17", "16:30", 45],
	);
	const move = localIntent(
		"Sposta il dentista di domani alle 16 a venerdì alle 17",
		today,
	);
	assert.deepEqual(
		[
			move.action,
			move.title,
			move.day,
			move.time,
			move.targetDay,
			move.targetTime,
		],
		["move", "dentista", "2026-11-17", "16:00", "2026-11-20", "17:00"],
	);
	assert.equal(
		localIntent("Fissa appuntamento domani alle sedici", today).title,
		null,
	);
	assert.equal(
		localIntent("Mostra gli appuntamenti di domani", today).action,
		"list",
	);
	assert.equal(localAnswer("Confermo."), "confirm");
	assert.equal(localAnswer("Non confermo"), null);
	assert.equal(localAnswer("Confermo ma cambia l’orario"), null);
	const sameDay = localIntent("Sposta visita domani alle 17", today);
	assert.deepEqual(
		[sameDay.time, sameDay.targetDay, sameDay.targetTime],
		[null, "2026-11-17", "17:00"],
	);
});

test("il backend diretto crea e sposta subito, ma elimina solo dopo conferma", async () => {
	const ts = await import("typescript");
	const { createRequire } = await import("node:module");
	const { readFile } = await import("node:fs/promises");
	const require = createRequire(import.meta.url);
	const { Temporal } = await import("@js-temporal/polyfill");
	const availability = await import("../src/calendar/availability.ts");
	const contracts = await import("../src/calendar/contracts.ts");
	const crypto = await import("../src/calendar/crypto.ts");
	const local = await import("../src/assistant/local-intent.ts");
	const intent = await import("../src/assistant/intent.ts");
	const source = await readFile(
		new URL("../src/assistant/service.ts", import.meta.url),
		"utf8",
	);
	const calls = [];
	let conflict = false;
	const day = Temporal.Now.plainDateISO("Europe/Rome")
		.add({ days: 2 })
		.toString();
	const start = availability.localInstant(day, "15:00");
	const end = availability.localInstant(day, "15:30");
	const owner = {
		client: null,
		profile: { id: "fixture" },
		direct: { access: "fixture", expires: Date.now() + 3600000 },
	};
	class CalendarError extends Error {
		constructor(status, message) {
			super(message);
			this.status = status;
		}
	}
	const modules = {
		"server-only": {},
		"./local-intent": local,
		"./direct-preferences": { directPreferences: { appointment_minutes: 30 } },
		"@/calendar/availability": availability,
		"@/calendar/contracts": contracts,
		"@/calendar/crypto": crypto,
		"@/calendar/google": {
			CalendarError,
			googleConfig: () => ({ key: Buffer.alloc(32, 7) }),
			googleCalendar: async () => ({}),
		},
		"@/calendar/service": {
			calendars: async () => [{ id: "fixture-calendar" }],
			calendarCommand: async (_, command) => {
				calls.push(command);
				if (command.operation === "events")
					return {
						events: [
							{
								id: "fixture",
								etag: '"v1"',
								summary: "Visita",
								start: { dateTime: start },
								end: { dateTime: end },
								editable: true,
							},
						],
					};
				if (conflict)
					return {
						available: false,
						saved: false,
						alternatives: [{ start, end }],
					};
				if (command.operation === "availability")
					return { available: true, alternatives: [] };
				return { saved: true, calendarName: "Calendario fittizio" };
			},
		},
		"./intent": intent,
		"./openai": {
			interpret: () => {
				throw Error("OpenAI non deve essere chiamato");
			},
		},
		"./usage": {
			reserve: () => {
				throw Error("Database non deve essere chiamato");
			},
		},
	};
	const output = ts.transpileModule(source, {
		compilerOptions: {
			module: ts.ModuleKind.CommonJS,
			target: ts.ScriptTarget.ES2022,
		},
	}).outputText;
	const exports = {};
	new Function("require", "exports", output)(
		(id) => (id in modules ? modules[id] : require(id)),
		exports,
	);
	const ask = (text, token) =>
		exports.handleIntent(owner, {
			id: "00000000-0000-4000-8000-000000000001",
			text,
			calendar: "fixture-calendar",
			conflicts: [],
			token,
		});
	const created = await ask(`Caricami visita il ${day} alle 16 per 30 minuti`);
	assert.match(created.message, /creato/);
	assert.equal(created.confirm, undefined);
	assert.ok(calls.some((c) => c.operation === "create"));
	calls.length = 0;
	const moved = await ask(`Sposta visita il ${day} alle 15 a ${day} alle 17`);
	assert.match(moved.message, /spostato/);
	assert.ok(calls.some((c) => c.operation === "update"));
	calls.length = 0;
	const deletion = await ask(`Cancella visita il ${day} alle 15`);
	assert.equal(deletion.confirm, true);
	assert.ok(!calls.some((c) => c.operation === "delete"));
	await ask("Non confermo", deletion.context);
	assert.ok(!calls.some((c) => c.operation === "delete"));
	await ask("Confermo", deletion.context);
	assert.equal(calls.filter((c) => c.operation === "delete").length, 1);
	conflict = true;
	const blocked = await ask(`Crea visita il ${day} alle 16`);
	assert.equal(blocked.alternatives.length, 1);
	conflict = false;
	const selected = await ask("Va bene il primo", blocked.context);
	assert.match(selected.message, /creato/);
});
