// Il client SSR salva la risposta Auth nei cookie. Escludi i token del provider
// prima che la sessione Supabase venga costruita, anche durante il rinnovo.
export async function withoutProviderTokens(response: Response) {
	if (!response.ok) return response;
	const payload: unknown = await response.clone().json();
	if (!payload || typeof payload !== "object") return response;
	const session = { ...payload } as Record<string, unknown>;
	delete session.provider_token;
	delete session.provider_refresh_token;

	const headers = new Headers(response.headers);
	headers.delete("content-length");
	headers.delete("content-encoding");
	headers.set("Cache-Control", "private, no-store");
	return Response.json(session, { status: response.status, headers });
}
