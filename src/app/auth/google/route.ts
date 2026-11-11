import { NextResponse } from "next/server";
import { appOrigin } from "@/auth/client";
import { forbiddenOrigin, privateRedirect, validOrigin } from "@/auth/http";
import { serverClient } from "@/auth/server";

export async function POST(request: Request) {
	if (!validOrigin(request)) return forbiddenOrigin();
	const client = await serverClient(true);
	if (!client) return privateRedirect("/accedi?stato=configurazione");
	const { data, error } = await client.auth.signInWithOAuth({
		provider: "google",
		options: {
			redirectTo: new URL("/auth/callback", appOrigin()).href,
			scopes: "openid email profile",
			queryParams: { prompt: "select_account" },
			skipBrowserRedirect: true,
		},
	});
	if (error || !data.url) return privateRedirect("/accedi?stato=accesso");
	return NextResponse.redirect(data.url, {
		status: 303,
		headers: { "Cache-Control": "private, no-store" },
	});
}
