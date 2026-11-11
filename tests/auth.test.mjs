import assert from "node:assert/strict";
import test from "node:test";
import { withoutProviderTokens } from "../src/auth/token-response.ts";
import { parsePreferences } from "../src/account/preferences.ts";

test("i token OAuth Google vengono rimossi prima del salvataggio della sessione", async () => {
	const original = {
		access_token: "sessione-supabase-fittizia",
		refresh_token: "rinnovo-supabase-fittizio",
		provider_token: "token-google-fittizio",
		provider_refresh_token: "rinnovo-google-fittizio",
		user: { id: "identificativo-fittizio" },
	};
	const response = await withoutProviderTokens(Response.json(original));
	const session = await response.json();
	assert.equal(session.access_token, original.access_token);
	assert.equal(session.refresh_token, original.refresh_token);
	assert.equal("provider_token" in session, false);
	assert.equal("provider_refresh_token" in session, false);
	assert.match(response.headers.get("cache-control"), /no-store/);
	const error = new Response("Errore", { status: 400 });
	assert.equal(await withoutProviderTokens(error), error);
});

test("le preferenze accettano soltanto orari e opzioni supportati", () => {
	const form = new FormData();
	form.set("work_start", "09:00");
	form.set("work_end", "18:00");
	form.set("appointment_minutes", "60");
	form.set("buffer_minutes", "15");
	form.append("work_days", "1");
	form.append("work_days", "5");
	assert.equal(parsePreferences(form).buffer_minutes, 15);
	form.append("work_days", "5");
	assert.equal(parsePreferences(form), null);
	form.delete("work_days");
	form.append("work_days", "1");
	form.set("work_start", "25:00");
	assert.equal(parsePreferences(form), null);
});
