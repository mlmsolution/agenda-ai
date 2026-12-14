import "server-only";

import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { appOrigin } from "@/auth/client";
import { seal, unseal } from "./crypto";

export const oauthPath = "/api/google/calendar";
export const scopes = [
	"openid",
	"https://www.googleapis.com/auth/calendar.calendarlist.readonly",
	"https://www.googleapis.com/auth/calendar.events.owned",
];
export const oauthCookie = "agenda-calendar-consent";

export class CalendarError extends Error {
	constructor(
		readonly status: number,
		message: string,
	) {
		super(message);
	}
}
export const disconnected = () =>
	new CalendarError(
		409,
		"Collega nuovamente Google Calendar dalle impostazioni.",
	);
export const unavailable = () =>
	new CalendarError(
		503,
		"Google Calendar non è disponibile. Riprova tra poco.",
	);

export function googleConfig() {
	const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim();
	const secret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim();
	const raw = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY?.trim() ?? "";
	const key = Buffer.from(raw, /^[a-f0-9]{64}$/i.test(raw) ? "hex" : "base64");
	if (!clientId || !secret || key.length !== 32) throw unavailable();
	return {
		clientId,
		secret,
		key,
		redirect: `${appOrigin() + oauthPath}/callback`,
	};
}

export async function googleFetch(url: string | URL, init: RequestInit = {}) {
	try {
		return await fetch(url, {
			...init,
			cache: "no-store",
			redirect: "error",
			signal: AbortSignal.timeout(12_000),
		});
	} catch {
		throw unavailable();
	}
}

type TokenResponse = {
	access_token: string;
	refresh_token?: string;
	expires_in: number;
	scope?: string;
};
type Tokens = { access: string; refresh: string; expires: number };
export type Owner = { client: SupabaseClient; profile: { id: string } };
export type CalendarOwner =
	| Owner
	| {
			client: null;
			profile: { id: string };
			direct: { access: string; expires: number };
	  };
type Connection = { credentials: string; revision: string };

export async function exchange(
	parameters: Record<string, string>,
): Promise<TokenResponse> {
	const { clientId, secret } = googleConfig();
	const response = await googleFetch("https://oauth2.googleapis.com/token", {
		method: "POST",
		body: new URLSearchParams({
			client_id: clientId,
			client_secret: secret,
			...parameters,
		}),
	});
	const data = await response.json();
	if (!response.ok) {
		if (data.error === "invalid_grant") throw disconnected();
		throw unavailable();
	}
	if (typeof data.access_token !== "string" || !(data.expires_in > 0))
		throw unavailable();
	return data;
}

export async function readConnection({ client, profile }: Owner) {
	const { data, error } = await client
		.from("calendar_connections")
		.select("credentials,revision")
		.eq("user_id", profile.id)
		.maybeSingle<Connection>();
	if (error)
		throw new CalendarError(503, "Archivio dei collegamenti non disponibile.");
	return data;
}

function credentialContext(owner: Owner) {
	return `google-calendar:${owner.profile.id}`;
}

function tokensFor(owner: Owner, row: Connection) {
	try {
		return unseal<Tokens>(
			row.credentials,
			googleConfig().key,
			credentialContext(owner),
		);
	} catch {
		throw disconnected();
	}
}

function pack(owner: Owner, response: TokenResponse, refresh: string) {
	return seal<Tokens>(
		{
			access: response.access_token,
			refresh,
			expires: Date.now() + response.expires_in * 1000,
		},
		googleConfig().key,
		credentialContext(owner),
	);
}

export async function saveConsent(owner: Owner, result: TokenResponse) {
	const grant = new Set(result.scope?.split(" "));
	if (
		!result.refresh_token ||
		!scopes.slice(1).every((scope) => grant.has(scope))
	) {
		throw new CalendarError(
			403,
			"Autorizza tutti i permessi richiesti per Google Calendar.",
		);
	}
	const { error } = await owner.client.from("calendar_connections").upsert({
		user_id: owner.profile.id,
		credentials: pack(owner, result, result.refresh_token),
		revision: randomUUID(),
	});
	if (error) throw unavailable();
}

async function remove(owner: Owner, revision: string) {
	const { error } = await owner.client
		.from("calendar_connections")
		.delete()
		.eq("user_id", owner.profile.id)
		.eq("revision", revision);
	if (error) throw unavailable();
}

export async function disconnect(owner: Owner) {
	const row = await readConnection(owner);
	if (!row) return;
	let refresh: string;
	try {
		refresh = tokensFor(owner, row).refresh;
	} catch {
		throw new CalendarError(
			409,
			"Revoca l’accesso nelle impostazioni del tuo account Google prima di ricollegarlo.",
		);
	}
	const response = await googleFetch("https://oauth2.googleapis.com/revoke", {
		method: "POST",
		body: new URLSearchParams({ token: refresh }),
	});
	if (!response.ok) {
		const data = await response.json().catch(() => null);
		if (response.status !== 400 || data?.error !== "invalid_token")
			throw unavailable();
	}
	await remove(owner, row.revision);
}

async function accessToken(owner: Owner, rejected?: string): Promise<string> {
	for (let attempt = 0; attempt < 3; attempt++) {
		const row = await readConnection(owner);
		if (!row) throw disconnected();
		const current = tokensFor(owner, row);
		if (current.expires > Date.now() + 60_000 && current.access !== rejected)
			return current.access;
		let fresh: TokenResponse;
		try {
			fresh = await exchange({
				grant_type: "refresh_token",
				refresh_token: current.refresh,
			});
		} catch (error) {
			if (!(error instanceof CalendarError) || error.status !== 409)
				throw error;
			const latest = await readConnection(owner);
			if (latest && latest.revision !== row.revision) continue;
			await remove(owner, row.revision);
			throw error;
		}
		const { data, error } = await owner.client
			.from("calendar_connections")
			.update({
				credentials: pack(owner, fresh, fresh.refresh_token ?? current.refresh),
				revision: randomUUID(),
			})
			.eq("user_id", owner.profile.id)
			.eq("revision", row.revision)
			.select("revision")
			.maybeSingle();
		if (error) throw unavailable();
		if (data) return fresh.access_token;
	}
	throw unavailable();
}

export async function googleCalendar(owner: CalendarOwner) {
	if (!owner.client && owner.direct.expires <= Date.now()) throw disconnected();
	let token = owner.client ? await accessToken(owner) : owner.direct.access;
	return async <T>(path: string, init: RequestInit = {}): Promise<T> => {
		const call = () => {
			const headers = new Headers(init.headers);
			headers.set("Authorization", `Bearer ${token}`);
			if (init.body) headers.set("Content-Type", "application/json");
			return googleFetch(`https://www.googleapis.com/calendar/v3${path}`, {
				...init,
				headers,
			});
		};
		let result = await call();
		if (result.status === 401 && owner.client) {
			token = await accessToken(owner, token);
			result = await call();
		}
		if (!result.ok) {
			if (result.status === 401) throw disconnected();
			if (result.status === 403)
				throw new CalendarError(
					403,
					"Google ha negato l’operazione. Verifica i permessi e l’attivazione dell’API Calendar.",
				);
			if (result.status === 404 || result.status === 410)
				throw new CalendarError(
					result.status,
					"Il calendario o l’appuntamento non è più disponibile.",
				);
			if (result.status === 409 || result.status === 412)
				throw new CalendarError(
					result.status,
					"L’appuntamento è cambiato. Aggiorna il calendario.",
				);
			if (result.status === 400)
				throw new CalendarError(
					422,
					"Google non ha accettato i dati dell’appuntamento.",
				);
			throw unavailable();
		}
		return result.status === 204 ? (undefined as T) : result.json();
	};
}
