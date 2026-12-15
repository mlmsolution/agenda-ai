import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { seal, unseal } from "@/calendar/crypto";
import { exchange, googleConfig, googleFetch, scopes } from "@/calendar/google";
import { privateRedirect } from "./http";
import { cookieOptions, directAllowed, saveDirect } from "./direct";

const flowCookie = "agenda-direct-oauth";
type Flow = { state: string; verifier: string; expires: number };

export async function beginDirect() {
	let stage = "configurazione";
	try {
		const { clientId, key, redirect } = googleConfig();
		stage = "sessione";
		const flow: Flow = {
			state: randomBytes(32).toString("base64url"),
			verifier: randomBytes(48).toString("base64url"),
			expires: Date.now() + 600_000,
		};
		(await cookies()).set(flowCookie, seal(flow, key, flowCookie), {
			...cookieOptions(),
			maxAge: 600,
		});
		const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
		url.search = new URLSearchParams({
			client_id: clientId,
			redirect_uri: redirect,
			response_type: "code",
			scope: [...scopes, "email"].join(" "),
			access_type: "online",
			prompt: "select_account",
			state: flow.state,
			code_challenge: createHash("sha256")
				.update(flow.verifier)
				.digest("base64url"),
			code_challenge_method: "S256",
		}).toString();
		return new Response(null, {
			status: 303,
			headers: {
				Location: url.href,
				"Cache-Control": "private, no-store",
				"Referrer-Policy": "no-referrer",
			},
		});
	} catch {
		return privateRedirect(`/accedi?stato=${stage}`);
	}
}

export async function finishDirect(request: Request) {
	const jar = await cookies();
	const saved = jar.get(flowCookie)?.value;
	jar.set(flowCookie, "", { ...cookieOptions(), maxAge: 0 });
	let stage = "sessione";
	try {
		const query = new URL(request.url).searchParams;
		const code = query.get("code");
		if (!saved || !code || query.has("error"))
			return privateRedirect("/accedi?stato=sessione");
		const { key, redirect } = googleConfig();
		const flow = unseal<Flow>(saved, key, flowCookie);
		if (flow.expires <= Date.now() || flow.state !== query.get("state"))
			return privateRedirect("/accedi?stato=sessione");
		stage = "autorizzazione";
		const token = await exchange({
			grant_type: "authorization_code",
			code,
			redirect_uri: redirect,
			code_verifier: flow.verifier,
		});
		const granted = new Set(token.scope?.split(" "));
		if (!scopes.slice(1).every((scope) => granted.has(scope)))
			return privateRedirect("/accedi?stato=negato");
		stage = "identita";
		const response = await googleFetch(
			"https://openidconnect.googleapis.com/v1/userinfo",
			{ headers: { Authorization: `Bearer ${token.access_token}` } },
		);
		if (!response.ok) return privateRedirect("/accedi?stato=identita");
		const identity = await response.json();
		if (
			typeof identity.sub !== "string" ||
			identity.email_verified !== true ||
			typeof identity.email !== "string" ||
			!directAllowed(identity.email)
		)
			return privateRedirect("/accedi?stato=negato");
		stage = "sessione";
		await saveDirect({
			id: identity.sub,
			email: identity.email,
			access: token.access_token,
			expires: Date.now() + Math.min(3600, token.expires_in) * 1000,
		});
		return privateRedirect("/agenda-diretta");
	} catch {
		return privateRedirect(`/accedi?stato=${stage}`);
	}
}
