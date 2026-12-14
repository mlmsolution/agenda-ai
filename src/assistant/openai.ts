import "server-only";
import { CalendarError } from "@/calendar/google";
import { intentInstructions, intentSchema, parseIntent } from "./intent";
import { reserve, settle } from "./usage";

export function assistantEnabled() {
	return (
		process.env.OPENAI_PAID_ENABLED === "true" &&
		Boolean(process.env.OPENAI_API_KEY?.trim()) &&
		Boolean(process.env.SUPABASE_SECRET_KEY?.trim())
	);
}

function apiKey() {
	if (!assistantEnabled())
		throw new CalendarError(503, "L’assistente OpenAI non è ancora attivo.");
	return process.env.OPENAI_API_KEY?.trim();
}

async function call(
	path: "/responses" | "/audio/transcriptions",
	body: BodyInit,
	key: string,
	json = false,
) {
	try {
		const response = await fetch(`https://api.openai.com/v1${path}`, {
			method: "POST",
			body,
			headers: {
				Authorization: `Bearer ${key}`,
				...(json && { "Content-Type": "application/json" }),
			},
			cache: "no-store",
			redirect: "error",
			signal: AbortSignal.timeout(30_000),
		});
		if (response.ok) return await response.json();
	} catch {
		// Non riportare il contenuto inviato o restituito dal provider.
	}
	throw new CalendarError(
		502,
		"OpenAI non ha completato la richiesta. Puoi riprovare con un nuovo comando.",
	);
}

export async function transcribe(
	user: string,
	command: string,
	data: Uint8Array<ArrayBuffer>,
	seconds: number,
) {
	const key = apiKey();
	const cost = Math.ceil(seconds * 75);
	await reserve(user, command, "audio", Math.ceil(seconds) * 75);
	const form = new FormData();
	form.set("model", "gpt-transcribe");
	form.set(
		"file",
		new Blob([data], { type: "audio/wav" }),
		"registrazione.wav",
	);
	form.set("languages[]", "it");
	const result = await call("/audio/transcriptions", form, key ?? "");
	await settle(user, command, "audio", cost);
	if (typeof result.text !== "string" || !result.text.trim())
		throw new CalendarError(
			422,
			"Non ho riconosciuto parole nella registrazione.",
		);
	return result.text.trim().slice(0, 1000);
}

export async function interpret(
	user: string,
	command: string,
	text: string,
	today: string,
	alternatives: string[],
) {
	const key = apiKey();
	await reserve(user, command, "intent", 900);
	const body = JSON.stringify({
		model: "gpt-6-luna",
		store: false,
		service_tier: "default",
		reasoning: { effort: "low" },
		max_output_tokens: 600,
		instructions: intentInstructions,
		input: JSON.stringify({
			oggi: today,
			alternative: alternatives,
			richiesta: text,
		}),
		text: {
			format: {
				type: "json_schema",
				name: "intento_agenda",
				strict: true,
				schema: intentSchema,
			},
		},
	});
	const result = await call("/responses", body, key ?? "", true);
	const usage = result.usage;
	if (
		Number.isSafeInteger(usage?.input_tokens) &&
		Number.isSafeInteger(usage?.output_tokens)
	) {
		await settle(
			user,
			command,
			"intent",
			Math.ceil(usage.input_tokens * 0.1 + usage.output_tokens * 0.5),
		);
	}
	const message = result.output?.find(
		(item: { type: string }) => item.type === "message",
	);
	const content = message?.content?.find(
		(item: { type: string }) => item.type === "output_text",
	);
	const intent =
		typeof content?.text === "string"
			? parseIntent(JSON.parse(content.text))
			: null;
	if (result.status !== "completed" || !intent)
		throw new CalendarError(
			422,
			"Non ho interpretato la richiesta. Riformulala con una data e un orario.",
		);
	return intent;
}
