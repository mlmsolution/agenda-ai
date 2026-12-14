const OFFLINE_CACHE = "agenda-ai-pubblico-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches.open(OFFLINE_CACHE).then((cache) =>
			cache.add(
				new Request(OFFLINE_URL, {
					cache: "reload",
					credentials: "omit",
					redirect: "error",
				}),
			),
		),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(
				keys
					.filter(
						(key) =>
							/^agenda-ai-pubblico-v\d+$/.test(key) && key !== OFFLINE_CACHE,
					)
					.map((key) => caches.delete(key)),
			);
			await self.clients.claim();
		})(),
	);
});

self.addEventListener("fetch", (event) => {
	const request = event.request;
	const url = new URL(request.url);
	if (
		request.method !== "GET" ||
		request.mode !== "navigate" ||
		url.origin !== self.location.origin
	)
		return;
	if (
		["/api", "/auth", "/agenda", "/agenda-diretta", "/accedi"].some(
			(prefix) =>
				url.pathname === prefix || url.pathname.startsWith(`${prefix}/`),
		)
	)
		return;
	// Le navigazioni usano sempre la rete. L’unica risorsa in cache è il documento offline pubblico.
	event.respondWith(
		fetch(request).catch(async () => {
			const cache = await caches.open(OFFLINE_CACHE);
			return (
				(await cache.match(OFFLINE_URL)) ??
				new Response("Connessione assente.", {
					status: 503,
					headers: { "Content-Type": "text/plain; charset=utf-8" },
				})
			);
		}),
	);
});
