import assert from "node:assert/strict";
import test from "node:test";
import {
	alternativesFor,
	conflictFor,
	defaultPreferences,
	DEMO_DAY,
	eventsFor,
	exampleCommands,
	initialEvents,
	parseCommand,
	shiftMonth,
	weekStart,
} from "../src/demo/model.ts";

test("interpreta gli esempi italiani e rifiuta orari impossibili", () => {
	const booking = parseCommand(exampleCommands[1], 60);
	assert.equal(booking.type, "create");
	const titledDay = parseCommand("Fissa Revisione del lunedì oggi alle 16", 60);
	assert.equal(titledDay.draft.day, DEMO_DAY);
	assert.equal(titledDay.draft.title, "Revisione del lunedì");
	assert.deepEqual(booking.draft, {
		title: "una chiamata di progetto",
		day: "2026-11-11",
		start: 900,
		duration: 30,
		category: "Assistente",
	});
	assert.deepEqual(parseCommand(exampleCommands[2], 60), {
		type: "list",
		day: DEMO_DAY,
	});
	assert.deepEqual(parseCommand("Fissa una chiamata oggi alle 14:70", 60), {
		type: "unknown",
	});
	assert.deepEqual(parseCommand("Fissa una chiamata oggi alle 23:30", 60), {
		type: "unknown",
	});
});

test("trova tre alternative libere e applica il margine configurato", () => {
	const { draft } = parseCommand(exampleCommands[0], 60);
	const elia = initialEvents.elia;
	const conflicting = conflictFor(elia, draft, 0);
	assert.equal(conflicting.title, "Riunione di progetto");
	const suggestions = alternativesFor(elia, draft, defaultPreferences);
	assert.equal(suggestions.length, 3);
	assert.equal(
		new Set(suggestions.map((slot) => `${slot.day}/${slot.start}`)).size,
		3,
	);
	assert.ok(suggestions.every((slot) => !conflictFor(elia, slot, 0)));
	const adjacent = { ...draft, start: 690 };
	assert.equal(conflictFor(elia, adjacent, 0), undefined);
	assert.equal(conflictFor(elia, adjacent, 5)?.id, conflicting.id);
	assert.deepEqual(
		alternativesFor(elia, draft, { ...defaultPreferences, workEnd: "09:30" }),
		[],
	);
});

test("le agende di esempio sono distinte e i cambi di periodo sono corretti", () => {
	assert.equal(eventsFor(initialEvents.elia, DEMO_DAY).length, 3);
	assert.equal(eventsFor(initialEvents.nora, DEMO_DAY).length, 2);
	assert.equal(weekStart("2026-11-15"), "2026-11-09");
	assert.equal(shiftMonth("2026-12-31", 1), "2027-01-01");
});
