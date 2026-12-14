import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { appOrigin } from "@/auth/client";
import { forbiddenOrigin, privateRedirect, validOrigin } from "@/auth/http";
import { account } from "@/auth/server";
import { directMode } from "@/auth/mode";
import { finishDirect } from "@/auth/direct-oauth";
import { seal, unseal } from "@/calendar/crypto";
import {
	disconnect,
	exchange,
	googleConfig,
	googleFetch,
	oauthCookie,
	oauthPath,
	readConnection,
	saveConsent,
	scopes,
} from "@/calendar/google";

type Context = { params: Promise<{ azione: string }> };
type Consent = {
	account: string;
	state: string;
	verifier: string;
	expiry: number;
};
const settings = (status: string) =>
	privateRedirect(`/agenda/impostazioni?calendario=${status}`);
const options = () => ({
	path: oauthPath,
	httpOnly: true,
	sameSite: "lax" as const,
	secure: appOrigin().startsWith("https:"),
	maxAge: 600,
});

export async function POST(request: Request, { params }: Context) {
	if (!validOrigin(request)) return forbiddenOrigin();
	const owner = await account();
	if (!owner) return privateRedirect("/accedi");
	try {
		const { azione } = await params;
		if (azione === "scollega") {
			await disconnect(owner);
			return settings("scollegato");
		}
		if (azione !== "collega") return new Response(null, { status: 404 });
		if (await readConnection(owner)) return settings("gia-collegato");
		const { clientId, key, redirect } = googleConfig();
		const state = randomBytes(32).toString("base64url");
		const verifier = randomBytes(48).toString("base64url");
		const jar = await cookies();
		jar.set(
			oauthCookie,
			seal<Consent>(
				{
					account: owner.profile.id,
					state,
					verifier,
					expiry: Date.now() + 600_000,
				},
				key,
				"calendar-consent",
			),
			options(),
		);
		const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
		url.search = new URLSearchParams({
			client_id: clientId,
			redirect_uri: redirect,
			response_type: "code",
			access_type: "offline",
			prompt: "consent select_account",
			scope: scopes.join(" "),
			state,
			code_challenge: createHash("sha256").update(verifier).digest("base64url"),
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
		return settings("errore");
	}
}

export async function GET(request: Request, { params }: Context) {
	if ((await params).azione !== "callback")
		return new Response(null, { status: 404 });
	if (directMode()) return finishDirect(request);
	const jar = await cookies();
	const saved = jar.get(oauthCookie)?.value;
	jar.set(oauthCookie, "", { ...options(), maxAge: 0 });
	const owner = await account();
	if (!owner) return privateRedirect("/accedi");
	try {
		const query = new URL(request.url).searchParams;
		const code = query.get("code");
		if (!saved || !code || query.has("error")) return settings("annullato");
		const { key, redirect } = googleConfig();
		const consent = unseal<Consent>(saved, key, "calendar-consent");
		if (
			consent.expiry < Date.now() ||
			consent.account !== owner.profile.id ||
			consent.state !== query.get("state") ||
			(await readConnection(owner))
		)
			return settings("annullato");
		const result = await exchange({
			grant_type: "authorization_code",
			code,
			redirect_uri: redirect,
			code_verifier: consent.verifier,
		});
		const [identity, user] = await Promise.all([
			googleFetch("https://openidconnect.googleapis.com/v1/userinfo", {
				headers: { Authorization: `Bearer ${result.access_token}` },
			}),
			owner.client.auth.getUser(),
		]);
		if (!identity.ok) return settings("errore");
		const { sub } = await identity.json();
		if (
			typeof sub !== "string" ||
			!user.data.user?.identities?.some(
				(item) => item.provider === "google" && item.identity_data?.sub === sub,
			)
		)
			return settings("account-diverso");
		await saveConsent(owner, result);
		return settings("collegato");
	} catch {
		return settings("errore");
	}
}
