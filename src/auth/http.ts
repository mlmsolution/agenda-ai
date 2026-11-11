import { NextResponse } from "next/server";
import { appOrigin } from "./client";

export function privateRedirect(path: string) {
	return NextResponse.redirect(new URL(path, appOrigin()), {
		status: 303,
		headers: { "Cache-Control": "private, no-store" },
	});
}

export function validOrigin(request: Request) {
	return request.headers.get("origin") === appOrigin();
}

export function forbiddenOrigin() {
	return new Response("Origine della richiesta non consentita.", {
		status: 403,
		headers: {
			"Cache-Control": "private, no-store",
			"Content-Type": "text/plain; charset=utf-8",
		},
	});
}
