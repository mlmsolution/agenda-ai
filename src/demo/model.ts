export const DEMO_DAY = "2026-11-10";

export type Day = string;
export type Appointment = {
	id: string;
	title: string;
	day: Day;
	start: number;
	duration: number;
	category: string;
};
export type Draft = Omit<Appointment, "id">;
export type Preferences = {
	voice: boolean;
	duration: number;
	buffer: number;
	workStart: string;
	workEnd: string;
	lunch: boolean;
	days: number[];
};
export type DemoProfile = {
	id: string;
	name: string;
	initials: string;
	role: "ADMIN" | "USER";
	used: number;
	quota: number;
	active: boolean;
};

export const profiles: DemoProfile[] = [
	{
		id: "elia",
		name: "Elia",
		initials: "EL",
		role: "ADMIN",
		used: 12,
		quota: 100,
		active: true,
	},
	{
		id: "nora",
		name: "Nora",
		initials: "NO",
		role: "USER",
		used: 7,
		quota: 100,
		active: true,
	},
];

export const defaultPreferences: Preferences = {
	voice: false,
	duration: 60,
	buffer: 0,
	workStart: "09:00",
	workEnd: "18:00",
	lunch: true,
	days: [1, 2, 3, 4, 5],
};

const weekdays = [
	"domenica",
	"lunedì",
	"martedì",
	"mercoledì",
	"giovedì",
	"venerdì",
	"sabato",
];
export const dayNames = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

const samples: Record<string, Appointment[]> = {
	elia: [
		{
			id: "brief",
			title: "Riunione di progetto",
			day: DEMO_DAY,
			start: 630,
			duration: 60,
			category: "Lavoro",
		},
		{
			id: "pause",
			title: "Pranzo con il gruppo",
			day: DEMO_DAY,
			start: 780,
			duration: 60,
			category: "Personale",
		},
		{
			id: "planning",
			title: "Pianificazione settimanale",
			day: DEMO_DAY,
			start: 900,
			duration: 45,
			category: "Lavoro",
		},
		{
			id: "prototype",
			title: "Revisione del prototipo",
			day: "2026-11-11",
			start: 600,
			duration: 45,
			category: "Lavoro",
		},
		{
			id: "design",
			title: "Presentazione progetto",
			day: "2026-11-12",
			start: 870,
			duration: 60,
			category: "Lavoro",
		},
		{
			id: "notes",
			title: "Aggiornamento del team",
			day: "2026-11-13",
			start: 660,
			duration: 30,
			category: "Lavoro",
		},
	],
	nora: [
		{
			id: "workshop",
			title: "Laboratorio di scrittura",
			day: DEMO_DAY,
			start: 600,
			duration: 90,
			category: "Personale",
		},
		{
			id: "review",
			title: "Revisione del programma",
			day: DEMO_DAY,
			start: 960,
			duration: 60,
			category: "Lavoro",
		},
	],
};

export const initialEvents = samples;
export const exampleCommands = [
	"Fissa una revisione del preventivo oggi alle 10:30",
	"Fissa una chiamata di progetto domani alle 15 per 30 minuti",
	"Che appuntamenti ho oggi?",
];

function dateOf(day: Day) {
	return new Date(`${day}T12:00:00Z`);
}

export function addDays(day: Day, offset: number): Day {
	const date = dateOf(day);
	date.setUTCDate(date.getUTCDate() + offset);
	return date.toISOString().slice(0, 10);
}

export function weekStart(day: Day) {
	return addDays(day, -((dateOf(day).getUTCDay() + 6) % 7));
}

export function monthStart(day: Day) {
	return `${day.slice(0, 7)}-01`;
}

export function shiftMonth(day: Day, offset: number) {
	const date = dateOf(monthStart(day));
	date.setUTCMonth(date.getUTCMonth() + offset);
	return date.toISOString().slice(0, 10);
}

export function dateLabel(
	day: Day,
	format: "long" | "short" | "month" = "long",
) {
	const styles: Record<typeof format, Intl.DateTimeFormatOptions> = {
		long: { weekday: "long", day: "numeric", month: "long" },
		short: { day: "numeric", month: "short" },
		month: { month: "long", year: "numeric" },
	};
	return new Intl.DateTimeFormat("it-IT", {
		...styles[format],
		timeZone: "UTC",
	}).format(dateOf(day));
}

export function timeLabel(minutes: number) {
	return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function minutesOf(time: string) {
	const [hours, minutes] = time.split(":").map(Number);
	return hours * 60 + minutes;
}

export function eventsFor(events: Appointment[], day: Day) {
	return events
		.filter((event) => event.day === day)
		.sort((first, second) => first.start - second.start);
}

export function conflictFor(
	events: Appointment[],
	draft: Draft,
	buffer: number,
) {
	return eventsFor(events, draft.day).find(
		(event) =>
			draft.start < event.start + event.duration + buffer &&
			event.start < draft.start + draft.duration + buffer,
	);
}

export function alternativesFor(
	events: Appointment[],
	draft: Draft,
	preferences: Preferences,
) {
	const candidates: Draft[] = [];
	for (let offset = 0; offset <= 7; offset++) {
		const day = addDays(draft.day, offset);
		if (!preferences.days.includes(dateOf(day).getUTCDay())) continue;
		const end = minutesOf(preferences.workEnd);
		for (
			let start = minutesOf(preferences.workStart);
			start + draft.duration <= end;
			start += 30
		) {
			if (preferences.lunch && start < 840 && start + draft.duration > 780)
				continue;
			const candidate = { ...draft, day, start };
			if (!conflictFor(events, candidate, preferences.buffer))
				candidates.push(candidate);
		}
	}
	const distance = (candidate: Draft) => {
		const offset =
			(dateOf(candidate.day).valueOf() - dateOf(draft.day).valueOf()) /
			86_400_000;
		return Math.abs(offset * 1440 + candidate.start - draft.start);
	};
	return candidates.sort((a, b) => distance(a) - distance(b)).slice(0, 3);
}

function commandDay(input: string) {
	if (/\boggi\b/i.test(input)) return DEMO_DAY;
	if (/\bdopodomani\b/i.test(input)) return addDays(DEMO_DAY, 2);
	if (/\bdomani\b/i.test(input)) return addDays(DEMO_DAY, 1);
	const weekday = weekdays.findIndex((name) =>
		input.toLowerCase().includes(name),
	);
	if (weekday < 0) return DEMO_DAY;
	return addDays(
		DEMO_DAY,
		(weekday - dateOf(DEMO_DAY).getUTCDay() + 7) % 7 || 7,
	);
}

export function parseCommand(
	input: string,
	durationDefault: number,
):
	| { type: "list"; day: Day }
	| { type: "create"; draft: Draft }
	| { type: "unknown" } {
	if (/^(che|quali|mostra|riepiloga|elenca)\b/i.test(input))
		return { type: "list", day: commandDay(input) };
	const command =
		/^(?:fissa(?:mi)?|prenota(?:mi)?|aggiungi|crea)\s+(.+?)\s+(?:alle|all[’'])\s*(\d{1,2})(?:[:.](\d{2}))?(?:\s+per\s+(\d{1,3})\s+minuti?)?[.!]?$/i.exec(
			input,
		);
	if (!command) return { type: "unknown" };

	const datedTitle =
		/\s+(?:per\s+)?(oggi|domani|dopodomani|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)$/i.exec(
			command[1],
		);
	const day = datedTitle ? commandDay(datedTitle[1]) : DEMO_DAY;
	const title = command[1].slice(0, datedTitle?.index).trim();
	const hour = Number(command[2]);
	const minute = Number(command[3] || 0);
	const duration = Number(command[4] || durationDefault);
	const start = hour * 60 + minute;
	if (
		!title ||
		hour > 23 ||
		minute > 59 ||
		duration < 15 ||
		duration > 240 ||
		start + duration > 1440
	)
		return { type: "unknown" };

	return {
		type: "create",
		draft: { title, day, start, duration, category: "Assistente" },
	};
}
