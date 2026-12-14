import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

test("la build serve le schermate italiane, il manifest e la pagina 404", async (context) => {
	const server = spawn(
		process.execPath,
		[
			require.resolve("next/dist/bin/next"),
			"start",
			"--hostname",
			"127.0.0.1",
			"--port",
			"0",
		],
		{
			env: {
				...process.env,
				APP_URL: "http://localhost:3000",
				AGENDA_MODE: "supabase",
				SUPABASE_URL: "",
				SUPABASE_PUBLISHABLE_KEY: "",
			},
		},
	);
	context.after(() => server.kill());

	const url = await new Promise((resolve, reject) => {
		let output = "";
		const timer = setTimeout(() => {
			reject(new Error(`Il server non si è avviato.\n${output}`));
		}, 15_000);

		server.once("error", reject);
		server.once("exit", (code) => {
			clearTimeout(timer);
			reject(new Error(`Next.js è terminato con codice ${code}.\n${output}`));
		});
		server.stderr.on("data", (chunk) => {
			output += chunk;
		});
		server.stdout.on("data", (chunk) => {
			output += chunk;
			const address = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
			if (address && output.includes("Ready")) {
				clearTimeout(timer);
				resolve(address);
			}
		});
	});

	const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
	assert.equal(response.status, 200);
	const html = await response.text();
	assert.match(html, /<html lang="it">/);
	assert.match(html, /<title>Agenda AI<\/title>/);
	assert.match(
		html,
		/<h1[^>]*>La tua agenda,\s*<span>organizzata con la voce\.<\/span><\/h1>/,
	);

	const missing = await fetch(new URL("/pagina-inesistente", url), {
		signal: AbortSignal.timeout(5_000),
	});
	assert.equal(missing.status, 404);
	const missingHtml = await missing.text();
	assert.match(missingHtml, /<html lang="it">/);
	assert.match(missingHtml, /<title>Pagina non trovata \| Agenda AI<\/title>/);
	assert.match(missingHtml, /<h1[^>]*>Pagina non trovata<\/h1>/);
	assert.match(
		missingHtml,
		/<a[^>]*href="\/"[^>]*>Torna alla pagina iniziale<\/a>/,
	);

	const screens = [
		["/demo", "Ciao, Elia."],
		["/demo/calendario", "Calendario"],
		["/demo/assistente", "Assistente"],
		["/demo/impostazioni", "Impostazioni"],
		["/demo/amministrazione", "Amministrazione"],
		["/privacy", "Informativa privacy"],
		["/termini", "Termini di utilizzo"],
	];
	for (const [route, heading] of screens) {
		const page = await fetch(new URL(route, url), {
			signal: AbortSignal.timeout(5_000),
		});
		assert.equal(page.status, 200, route);
		assert.ok((await page.text()).includes(`>${heading}</h1>`), route);
	}

	const manifestResponse = await fetch(new URL("/manifest.webmanifest", url));
	for (const route of [
		"/agenda",
		"/agenda/impostazioni",
		"/agenda/assistente",
		"/agenda/amministrazione",
	]) {
		const response = await fetch(new URL(route, url), { redirect: "manual" });
		assert.equal(response.status, 307, route);
		assert.equal(
			new URL(response.headers.get("location"), url).pathname,
			"/accedi",
		);
		assert.match(response.headers.get("cache-control"), /no-store/);
	}
	const unauthenticatedAssistant = await fetch(
		new URL("/api/agenda/assistente", url),
		{
			method: "POST",
			headers: { Origin: "http://localhost:3000" },
		},
	);
	assert.equal(unauthenticatedAssistant.status, 401);
	assert.match(
		unauthenticatedAssistant.headers.get("cache-control"),
		/no-store/,
	);
	for (const route of ["/auth/google", "/auth/logout"]) {
		const denied = await fetch(new URL(route, url), {
			method: "POST",
			headers: { Origin: "https://estraneo.example" },
			redirect: "manual",
		});
		assert.equal(denied.status, 403);
		assert.equal(
			(await fetch(new URL(route, url), { redirect: "manual" })).status,
			405,
		);
	}
	const logout = await fetch(new URL("/auth/logout", url), {
		method: "POST",
		redirect: "manual",
		headers: {
			Origin: "http://localhost:3000",
			Cookie: "agenda-ai-session=sessione-fittizia",
		},
	});
	assert.equal(logout.status, 303);
	assert.match(logout.headers.get("set-cookie"), /Max-Age=0/i);
	assert.match(logout.headers.get("set-cookie"), /HttpOnly/i);
	const login = await fetch(new URL("/auth/google", url), {
		method: "POST",
		headers: { Origin: "http://localhost:3000" },
		redirect: "manual",
	});
	assert.equal(login.status, 303);
	assert.equal(
		new URL(login.headers.get("location")).searchParams.get("stato"),
		"configurazione",
	);
	const callback = await fetch(
		new URL("/auth/callback?code=codice-fittizio", url),
		{ redirect: "manual" },
	);
	assert.equal(callback.status, 303);
	assert.equal(
		new URL(callback.headers.get("location")).searchParams.get("stato"),
		"configurazione",
	);
	assert.equal(manifestResponse.status, 200);
	const manifest = await manifestResponse.json();
	assert.equal(manifest.lang, "it");
	assert.equal(manifest.start_url, "/agenda");
	assert.equal(manifest.display, "standalone");
	for (const icon of manifest.icons) {
		const response = await fetch(new URL(icon.src, url));
		assert.equal(response.status, 200);
		assert.equal(response.headers.get("content-type"), "image/png");
		const bytes = Buffer.from(await response.arrayBuffer());
		const size = Number(icon.sizes.split("x")[0]);
		assert.equal(bytes.readUInt32BE(16), size);
		assert.equal(bytes.readUInt32BE(20), size);
	}

	const worker = await fetch(new URL("/sw.js", url));
	assert.equal(worker.status, 200);
	assert.match(worker.headers.get("cache-control"), /no-store/);
	assert.equal(worker.headers.get("x-content-type-options"), "nosniff");
});
