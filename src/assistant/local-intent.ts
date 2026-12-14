import { Temporal } from "@js-temporal/polyfill";
import type { Intent } from "./intent.ts";

const weekdays = [
	"lunedì",
	"martedì",
	"mercoledì",
	"giovedì",
	"venerdì",
	"sabato",
	"domenica",
];
const months = [
	"gennaio",
	"febbraio",
	"marzo",
	"aprile",
	"maggio",
	"giugno",
	"luglio",
	"agosto",
	"settembre",
	"ottobre",
	"novembre",
	"dicembre",
];
const writtenDate = new RegExp(
	`\\b(\\d{1,2})\\s+(${months.join("|")})\\s+(\\d{4})\\b`,
	"giu",
);
const words = [
	"zero",
	"una",
	"due",
	"tre",
	"quattro",
	"cinque",
	"sei",
	"sette",
	"otto",
	"nove",
	"dieci",
	"undici",
	"dodici",
	"tredici",
	"quattordici",
	"quindici",
	"sedici",
	"diciassette",
	"diciotto",
	"diciannove",
	"venti",
	"ventuno",
	"ventidue",
	"ventitré",
];
const number = (value: string) =>
	/^\d+$/.test(value)
		? Number(value)
		: value === "uno" || value === "un"
			? 1
			: words.indexOf(value);

export function localTime(text: string) {
	const match =
		/\b(?:alle|all['’]|ore)\s*(\d{1,2}(?!\d)|[a-zà-ù]+)(?::(\d{2})|\s+e\s+(mezza|un quarto))?/iu.exec(
			text,
		);
	if (!match) return null;
	const hour = number(match[1].toLowerCase());
	const minute = match[2]
		? Number(match[2])
		: match[3] === "mezza"
			? 30
			: match[3]
				? 15
				: 0;
	return hour >= 0 && hour <= 23 && minute <= 59
		? `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
		: null;
}

function localDay(text: string, today: string) {
	const date = Temporal.PlainDate.from(today);
	const iso = /\b\d{4}-\d{2}-\d{2}\b/.exec(text)?.[0];
	if (iso) {
		try {
			return Temporal.PlainDate.from(iso).toString();
		} catch {
			return null;
		}
	}
	if (/\bdopodomani\b/i.test(text)) return date.add({ days: 2 }).toString();
	if (/\bdomani\b/i.test(text)) return date.add({ days: 1 }).toString();
	if (/\boggi\b/i.test(text)) return today;
	const weekday = weekdays.findIndex((day) => text.toLowerCase().includes(day));
	return weekday < 0
		? null
		: date.add({ days: (weekday + 8 - date.dayOfWeek) % 7 || 7 }).toString();
}

export function localIntent(text: string, today: string): Intent {
	const input = text
		.trim()
		.replace(/\bappuntmaneto\b/giu, "appuntamento")
		.replace(
			writtenDate,
			(_, day: string, month: string, year: string) =>
				`${year}-${String(months.indexOf(month.toLowerCase()) + 1).padStart(2, "0")}-${day.padStart(2, "0")}`,
		)
		.replace(
			/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g,
			(_, day: string, month: string, year: string) =>
				`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`,
		);
	const action = /^(sposta(?:mi)?|rimanda|posticipa|modifica(?:mi)?)\b/i.test(
		input,
	)
		? "move"
		: /^(elimina|cancella|rimuovi)\b/i.test(input)
			? "delete"
			: /^(mostra|elenca|leggi|cosa ho|che appuntamenti)\b/i.test(input)
				? "list"
				: /^(sono libero|sono libera|verifica|controlla|trova)\b/i.test(input)
					? "availability"
					: /^(fissa(?:mi)?|crea(?:mi)?|aggiungi(?:mi)?|carica(?:mi)?|inserisci(?:mi)?|prenota|programma)\b/i.test(
								input,
							)
						? "create"
						: "clarify";
	const content = input.replace(/^[^\s]+\s*/u, "");
	const [original, target] =
		action === "move"
			? content.split(
					/\s+(?:(?:a|per)\s+(?=(?:oggi|domani|dopodomani|\d{4}-|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica))|(?:al|per il)\s+(?=\d{4}-))/iu,
					2,
				)
			: [content];
	const parts = action === "move" ? original : input;
	const quoted = /[«“"]([^»”"]+)[»”"]/u.exec(text)?.[1];
	const subject = original
		.replace(
			/^(?:(?:un|una|il|la|lo)\s+)?(?:appuntamento|evento)(?:\s+(?:per|intitolato|dal))?(?:\s+|$)/iu,
			"",
		)
		.replace(/^(?:il|la|lo)\s+/iu, "")
		.split(
			/\s+(?:oggi|domani|dopodomani|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|alle|ore|\d{4}-\d{2}-\d{2}|per\s+(?:\d|mezz|un[ao]?\s+or))/iu,
		)[0]
		.replace(/\s+(?:di|del|della|il|per il|per la)$/iu, "")
		.replace(/[.,!?]+$/u, "")
		.trim();
	const usableSubject =
		subject &&
		!/^(?:oggi|domani|dopodomani|alle|ore|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|\d{4}-)/iu.test(
			subject,
		)
			? subject
			: null;
	const participant =
		/\bcon\s+(.+?)(?=\s+(?:(?:il\s+)?\d{4}-\d{2}-\d{2}|oggi\b|domani\b|dopodomani\b|alle\b|ore\b|per\s+\d)|$)/iu
			.exec(original)?.[1]
			.trim()
			.replace(/[.,!?]+$/u, "");
	const title =
		quoted ??
		(action === "create" &&
		participant &&
		(!usableSubject || /^con\s/iu.test(usableSubject))
			? `Appuntamento con ${participant}`
			: usableSubject);
	const duration = /\bper\s+(\d+|[a-zà-ù]+)\s+(minut[oi]|or[ae])\b/iu.exec(
		input,
	);
	const minutes = duration
		? number(duration[1].toLowerCase()) *
			(duration[2].toLowerCase().startsWith("or") ? 60 : 1)
		: /mezz['’ ]?ora/iu.test(input)
			? 30
			: null;
	return {
		action,
		day: localDay(parts, today),
		lastDay: null,
		time: action === "move" && !target ? null : localTime(parts),
		title:
			["create", "move", "delete"].includes(action) && title
				? title.slice(0, 200)
				: null,
		targetDay: target
			? localDay(target, today)
			: action === "move"
				? localDay(parts, today)
				: null,
		targetTime: target
			? localTime(target)
			: action === "move"
				? localTime(parts)
				: null,
		minutes: minutes && minutes >= 1 && minutes <= 720 ? minutes : null,
		option: null,
	};
}

export function localAnswer(text: string) {
	const answer = text
		.toLowerCase()
		.trim()
		.replace(/[.!?]+$/u, "");
	if (
		/^(confermo|sì confermo|si confermo|conferma operazione|confermo la cancellazione)$/u.test(
			answer,
		)
	)
		return "confirm";
	if (/^(no|annulla|annullo|lascia perdere)$/u.test(answer)) return "cancel";
	return null;
}
