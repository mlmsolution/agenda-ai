"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icon";

interface InstallPrompt extends Event {
	prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

let installPrompt: InstallPrompt | null = null;
const installChanged = "agenda-ai-installazione";

export function PwaSetup() {
	useEffect(() => {
		if ("serviceWorker" in navigator && window.isSecureContext) {
			void navigator.serviceWorker
				.register("/sw.js", { updateViaCache: "none" })
				.catch(() => {
					// L’anteprima rimane utilizzabile se il browser blocca i service worker.
				});
		}
		function capture(event: Event) {
			event.preventDefault();
			installPrompt = event as InstallPrompt;
			window.dispatchEvent(new Event(installChanged));
		}
		function clear() {
			installPrompt = null;
			window.dispatchEvent(new Event(installChanged));
		}
		window.addEventListener("beforeinstallprompt", capture);
		window.addEventListener("appinstalled", clear);
		return () => {
			window.removeEventListener("beforeinstallprompt", capture);
			window.removeEventListener("appinstalled", clear);
		};
	}, []);
	return null;
}

export function InstallApp() {
	const [ready, setReady] = useState(false);
	const [feedback, setFeedback] = useState("");

	useEffect(() => {
		function update() {
			setReady(Boolean(installPrompt));
		}
		update();
		window.addEventListener(installChanged, update);
		return () => window.removeEventListener(installChanged, update);
	}, []);

	async function install() {
		const prompt = installPrompt;
		if (!prompt) return;
		installPrompt = null;
		window.dispatchEvent(new Event(installChanged));
		try {
			const result = await prompt.prompt();
			setFeedback(
				result.outcome === "accepted"
					? "Installazione accettata."
					: "Installazione annullata.",
			);
		} catch {
			setFeedback(
				"Il browser non ha potuto aprire la richiesta di installazione.",
			);
		}
	}

	return (
		<section className="panel settings-panel">
			<div className="panel-heading">
				<span className="feature-icon">
					<Icon name="install" />
				</span>
				<div>
					<h2>Installa Agenda AI</h2>
					<p className="muted">Apri la PWA dalla schermata iniziale.</p>
				</div>
			</div>
			{ready && (
				<button className="button primary" type="button" onClick={install}>
					Installa l’app
				</button>
			)}
			<details className="install-help">
				<summary>Come installare l’app</summary>
				<p>
					Su iPhone, apri Agenda AI in Safari e usa Condividi → Aggiungi alla
					schermata Home. Su Android e desktop cerca l’opzione Installa app nel
					menu del browser.
				</p>
			</details>
			{feedback && (
				<p className="form-feedback" role="status">
					{feedback}
				</p>
			)}
		</section>
	);
}
