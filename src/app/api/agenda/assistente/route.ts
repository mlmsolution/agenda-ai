import { forbiddenOrigin, validOrigin } from "@/auth/http";
import { account } from "@/auth/server";
import { directAccount } from "@/auth/direct";
import { directMode } from "@/auth/mode";
import { wavDuration, wavLimit } from "@/assistant/audio";
import { assistantEnabled, transcribe } from "@/assistant/openai";
import {
	confirmIntent,
	handleIntent,
	selectAlternative,
} from "@/assistant/service";
import { CalendarError } from "@/calendar/google";

const respond = (body: unknown, status = 200) =>
	Response.json(body, {
		status,
		headers: { "Cache-Control": "private, no-store" },
	});
const uuid = (value: unknown): value is string =>
	typeof value === "string" &&
	/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
const id = (value: unknown): value is string =>
	typeof value === "string" &&
	value.length > 0 &&
	value.length <= 512 &&
	!/\p{Cc}/u.test(value);

async function bytes(request: Request, limit: number) {
	const reader = request.body?.getReader();
	if (!reader) throw new CalendarError(400, "Richiesta vuota.");
	const parts: Uint8Array[] = [];
	let length = 0;
	while (true) {
		const part = await reader.read();
		if (part.done) break;
		length += part.value.byteLength;
		if (length > limit) {
			await reader.cancel();
			throw new CalendarError(
				413,
				"La richiesta supera la dimensione consentita.",
			);
		}
		parts.push(part.value);
	}
	const data = new Uint8Array(length);
	let offset = 0;
	for (const part of parts) {
		data.set(part, offset);
		offset += part.byteLength;
	}
	return data;
}

export async function POST(request: Request) {
	if (!validOrigin(request)) return forbiddenOrigin();
	const owner = directMode() ? await directAccount() : await account();
	if (!owner) return respond({ error: "Accedi per usare l’assistente." }, 401);
	if (owner.client && !assistantEnabled())
		return respond({ error: "L’assistente OpenAI non è ancora attivo." }, 503);
	try {
		const type = request.headers.get("content-type")?.split(";")[0];
		if (type === "audio/wav") {
			if (!owner.client)
				return respond(
					{ error: "Usa Parla per il riconoscimento del browser." },
					415,
				);
			const command = request.headers.get("x-agenda-command");
			if (!uuid(command))
				throw new CalendarError(
					400,
					"Identificativo della registrazione non valido.",
				);
			const data = await bytes(request, wavLimit);
			const duration = wavDuration(data);
			if (!duration)
				throw new CalendarError(
					422,
					"Usa una registrazione WAV valida di massimo 60 secondi.",
				);
			return respond({
				transcript: await transcribe(owner.profile.id, command, data, duration),
			});
		}
		if (type !== "application/json")
			throw new CalendarError(415, "Formato della richiesta non supportato.");
		const raw = new TextDecoder().decode(await bytes(request, 16_384));
		const data = await Promise.resolve(raw)
			.then(JSON.parse)
			.catch(() => null);
		if (!data || typeof data !== "object")
			throw new CalendarError(400, "Richiesta non valida.");
		const token =
			typeof data.context === "string" && data.context.length <= 8192
				? data.context
				: undefined;
		if (data.operation === "confirm" && data.confirmed === true && token)
			return respond(await confirmIntent(owner, token));
		if (data.operation === "choose" && Number.isInteger(data.option) && token)
			return respond(await selectAlternative(owner, token, data.option));
		if (
			data.operation !== "interpret" ||
			!uuid(data.id) ||
			!id(data.calendar) ||
			typeof data.text !== "string" ||
			!data.text.trim() ||
			data.text.length > 1000 ||
			!Array.isArray(data.conflicts) ||
			data.conflicts.length > 9 ||
			!data.conflicts.every(id) ||
			(data.context !== undefined && !token)
		)
			throw new CalendarError(
				400,
				"Controlla il testo e il calendario scelto.",
			);
		return respond(
			await handleIntent(owner, {
				id: data.id,
				text: data.text.trim(),
				calendar: data.calendar,
				conflicts: data.conflicts,
				token,
			}),
		);
	} catch (error) {
		if (error instanceof CalendarError)
			return respond({ error: error.message }, error.status);
		return respond(
			{ error: "L’assistente non ha completato la richiesta." },
			503,
		);
	}
}
