import { type CookieMethodsServer, createServerClient } from "@supabase/ssr";
import { withoutProviderTokens } from "./token-response";

export const sessionCookie = "agenda-ai-session";

export function appOrigin() {
	const url = new URL(process.env.APP_URL ?? "http://localhost:3000");
	const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
	if (url.protocol !== "https:" && !(loopback && url.protocol === "http:")) {
		throw new Error("APP_URL deve usare HTTPS o un indirizzo di loopback.");
	}
	return url.origin;
}

export function createAgendaClient(cookies: CookieMethodsServer) {
	const url = process.env.SUPABASE_URL?.trim();
	const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
	if (!url || !key) return null;
	const origin = new URL(url).origin;
	return createServerClient(origin, key, {
		cookies,
		cookieOptions: {
			name: sessionCookie,
			path: "/",
			httpOnly: true,
			sameSite: "lax",
			secure: appOrigin().startsWith("https:"),
			maxAge: 60 * 60 * 24 * 30,
		},
		global: {
			fetch: async (input, init) => {
				const response = await fetch(input, { ...init, cache: "no-store" });
				const url = new URL(
					input instanceof Request ? input.url : String(input),
				);
				return url.origin === origin && url.pathname === "/auth/v1/token"
					? withoutProviderTokens(response)
					: response;
			},
		},
	});
}
