"use client";

type Recognition = {
	lang: string;
	onresult:
		| ((event: {
				results: ArrayLike<ArrayLike<{ transcript: string }>>;
		  }) => void)
		| null;
	onerror: ((event: { error: string }) => void) | null;
	onend: (() => void) | null;
	start: () => void;
	abort: () => void;
};

export function listen(
	onText: (text: string) => void,
	onFailure: (message: string) => void,
	onEnd: () => void,
) {
	const browser = window as Window & {
		SpeechRecognition?: new () => Recognition;
		webkitSpeechRecognition?: new () => Recognition;
	};
	const Recognition =
		browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
	if (!Recognition)
		throw new Error(
			"Il riconoscimento vocale non è disponibile in questo browser. Puoi scrivere la richiesta.",
		);
	const recognition = new Recognition();
	recognition.lang = "it-IT";
	let transcript = "";
	let failed = false;
	const timer = setTimeout(() => {
		failed = true;
		onFailure("Tempo di ascolto scaduto. Premi Parla per riprovare.");
		recognition.abort();
	}, 20_000);
	recognition.onresult = (event) => {
		transcript = event.results[0]?.[0]?.transcript.trim() ?? "";
	};
	recognition.onerror = ({ error }) => {
		failed = true;
		onFailure(
			error === "not-allowed"
				? "Consenti il microfono nel browser e riprova."
				: "Non sono riuscito ad ascoltarti. Riprova o scrivi la richiesta.",
		);
	};
	recognition.onend = () => {
		clearTimeout(timer);
		onEnd();
		if (transcript && !failed) onText(transcript);
		else if (!failed) onFailure("Non ho sentito parole. Riprova.");
	};
	try {
		recognition.start();
	} catch (error) {
		clearTimeout(timer);
		throw error;
	}
	return () => {
		clearTimeout(timer);
		recognition.onend = null;
		recognition.onerror = null;
		recognition.abort();
	};
}
