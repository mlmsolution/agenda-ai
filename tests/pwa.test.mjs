import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

test("il service worker salva solo il documento pubblico offline", async () => {
	const code = await readFile(
		new URL("../public/sw.js", import.meta.url),
		"utf8",
	);
	const handlers = new Map();
	const cached = [];
	const offline = new Response("Connessione assente");
	const cache = {
		add: async (request) => {
			cached.push(request);
		},
		match: async (path) => (path === "/offline.html" ? offline : undefined),
	};
	vm.runInNewContext(code, {
		self: {
			location: { origin: "https://agenda.test" },
			addEventListener: (name, handler) => handlers.set(name, handler),
		},
		caches: { open: async () => cache },
		fetch: async () => {
			throw new Error("Rete assente");
		},
		URL,
		Request: class {
			constructor(url, options) {
				Object.assign(this, { url, ...options });
			}
		},
		Response,
	});

	let installation;
	handlers.get("install")({
		waitUntil: (task) => {
			installation = task;
		},
	});
	await installation;
	assert.deepEqual(
		cached.map(({ url, credentials, redirect }) => [
			url,
			credentials,
			redirect,
		]),
		[["/offline.html", "omit", "error"]],
	);

	function offlineNavigation(path, method = "GET", mode = "navigate") {
		let response;
		handlers.get("fetch")({
			request: { url: new URL(path, "https://agenda.test").href, method, mode },
			respondWith: (result) => {
				response = result;
			},
		});
		return response;
	}
	assert.equal(await offlineNavigation("/demo/calendario"), offline);
	assert.equal(offlineNavigation("/agenda/impostazioni"), undefined);
	assert.equal(offlineNavigation("/agenda-diretta"), undefined);
	assert.equal(offlineNavigation("/accedi"), undefined);
	assert.equal(offlineNavigation("/api/google/calendar/callback"), undefined);
	assert.equal(offlineNavigation("/auth/callback"), undefined);
	assert.equal(offlineNavigation("/demo", "POST"), undefined);
	assert.equal(offlineNavigation("/demo", "GET", "cors"), undefined);
	assert.equal(offlineNavigation("https://altro.test"), undefined);
	assert.equal(cached.length, 1);
});
