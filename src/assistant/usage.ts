import "server-only";
import { createClient } from "@supabase/supabase-js";
import { CalendarError } from "@/calendar/google";

type Stage = "audio" | "intent" | "confirm";

function ledger() {
	const url = process.env.SUPABASE_URL;
	const key = process.env.SUPABASE_SECRET_KEY;
	if (!url || !key)
		throw new CalendarError(503, "Il conteggio dei consumi non è configurato.");
	return createClient(url, key, {
		auth: { persistSession: false, autoRefreshToken: false },
		global: {
			fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
		},
	});
}

export async function reserve(
	member: string,
	command: string,
	kind: Stage,
	cost: number,
) {
	const budget = Number(process.env.OPENAI_BUDGET_MICRO_USD ?? 5_000_000);
	if (!Number.isSafeInteger(budget) || budget < 0 || budget > 5_000_000)
		throw new CalendarError(
			503,
			"Il budget dell’assistente non è configurato.",
		);
	const { data, error } = await ledger().rpc("agenda_assistant_reserve", {
		member,
		command,
		kind,
		cost,
		budget,
	});
	if (error)
		throw new CalendarError(503, "Il conteggio dei consumi non è disponibile.");
	if (data === "duplicate")
		throw new CalendarError(
			409,
			"Questa richiesta è già stata elaborata o è in corso.",
		);
	if (data === "quota")
		throw new CalendarError(429, "Hai raggiunto il limite mensile di comandi.");
	if (data === "budget")
		throw new CalendarError(
			429,
			"Il budget complessivo dell’assistente è esaurito.",
		);
	if (data !== "ok") throw new CalendarError(403, "Operazione non consentita.");
}

export async function settle(
	member: string,
	command: string,
	kind: Stage,
	cost: number,
) {
	// Una contabilizzazione fallita lascia in vigore la prenotazione prudenziale.
	await ledger()
		.rpc("agenda_assistant_settle", { member, command, kind, cost })
		.then(
			() => undefined,
			() => undefined,
		);
}
