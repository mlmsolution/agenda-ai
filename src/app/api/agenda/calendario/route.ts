import { forbiddenOrigin, validOrigin } from "@/auth/http";
import { account } from "@/auth/server";
import { directAccount } from "@/auth/direct";
import { directMode } from "@/auth/mode";
import { parseCommand } from "@/calendar/contracts";
import {
	CalendarError,
	googleCalendar,
	readConnection,
} from "@/calendar/google";
import { calendarCommand, calendars } from "@/calendar/service";

const respond = (body: unknown, status = 200) =>
	Response.json(body, {
		status,
		headers: {
			"Cache-Control": "private, no-store",
			"Referrer-Policy": "no-referrer",
		},
	});

function failure(error: unknown) {
	return error instanceof CalendarError
		? respond({ error: error.message }, error.status)
		: respond(
				{ error: "Impossibile completare l’operazione sul calendario." },
				503,
			);
}

export async function GET() {
	const owner = directMode() ? await directAccount() : await account();
	if (!owner)
		return respond({ error: "Accedi per consultare il calendario." }, 401);
	try {
		if (owner.client && !(await readConnection(owner)))
			return respond({ connected: false, calendars: [] });
		return respond({
			connected: true,
			calendars: await calendars(await googleCalendar(owner)),
		});
	} catch (error) {
		return failure(error);
	}
}

export async function POST(request: Request) {
	if (!validOrigin(request)) return forbiddenOrigin();
	const owner = directMode() ? await directAccount() : await account();
	if (!owner)
		return respond({ error: "Accedi per consultare il calendario." }, 401);
	try {
		if (
			request.headers.get("content-type")?.split(";")[0] !== "application/json"
		)
			return respond({ error: "Formato della richiesta non valido." }, 415);
		const reader = request.body?.getReader();
		if (!reader) return respond({ error: "Richiesta vuota." }, 400);
		const decoder = new TextDecoder();
		let bytes = 0;
		let body = "";
		while (true) {
			const { value, done } = await reader.read();
			if (done) break;
			bytes += value.length;
			if (bytes > 16_384) {
				await reader.cancel();
				return respond({ error: "Richiesta troppo grande." }, 413);
			}
			body += decoder.decode(value, { stream: true });
		}
		const payload = await Promise.resolve(body + decoder.decode())
			.then(JSON.parse)
			.catch(() => null);
		const command = parseCommand(payload);
		if (!command)
			return respond(
				{ error: "Controlla i dati e la conferma dell’operazione." },
				400,
			);
		return respond(await calendarCommand(owner, command));
	} catch (error) {
		return failure(error);
	}
}
