"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "./icon";

const changed = "agenda-ai-tema-modificato";
const key = "agenda-ai-tema";

function isLight() {
	return document.documentElement.dataset.theme === "chiaro";
}

function subscribe(listener: () => void) {
	window.addEventListener(changed, listener);
	return () => window.removeEventListener(changed, listener);
}

function applyTheme(theme: string) {
	document.documentElement.dataset.theme = theme;
	window.dispatchEvent(new Event(changed));
}

export function ThemeToggle() {
	const light = useSyncExternalStore(subscribe, isLight, () => false);

	useEffect(() => {
		if (document.documentElement.dataset.theme) return;
		try {
			applyTheme(localStorage.getItem(key) === "chiaro" ? "chiaro" : "scuro");
		} catch {
			applyTheme("scuro");
		}
	}, []);

	function toggle() {
		const next = light ? "scuro" : "chiaro";
		applyTheme(next);
		try {
			localStorage.setItem(key, next);
		} catch {
			// La scelta rimane attiva nella pagina corrente.
		}
	}

	const label = light ? "Attiva tema scuro" : "Attiva tema chiaro";
	return (
		<button
			type="button"
			className="icon-button"
			onClick={toggle}
			aria-label={label}
			title={label}
		>
			<Icon name={light ? "moon" : "sun"} size={19} />
		</button>
	);
}
