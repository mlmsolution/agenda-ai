import { type NextRequest, NextResponse } from "next/server";
import { directMode } from "@/auth/mode";
import { createAgendaClient } from "@/auth/client";

export async function proxy(request: NextRequest) {
	if (directMode()) {
const response = NextResponse.next();
response.headers.set("Cache-Control","private, no-store");
return response;
}
let response = NextResponse.next({ request });
	const client = createAgendaClient({
		getAll: () => request.cookies.getAll(),
		setAll: (updates, headers) => {
			for (const { name, value } of updates) request.cookies.set(name, value);
			response = NextResponse.next({ request });
			for (const { name, value, options } of updates)
				response.cookies.set(name, value, options);
			new Headers(headers).forEach((value, name) => {
				response.headers.set(name, value);
			});
		},
	});

	if (client) await client.auth.getClaims();
	response.headers.set("Cache-Control", "private, no-store");
	return response;
}

export const config = {
	matcher: [
		"/agenda/:path*",
		"/api/agenda/:path*",
		"/api/google/calendar/:path*",
	],
};
