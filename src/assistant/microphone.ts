"use client";

import { audioLimit, encodeWav } from "./audio";

export async function microphone(
	complete: (audio: ArrayBuffer | null) => void,
) {
	if (
		!navigator.mediaDevices?.getUserMedia ||
		typeof AudioContext === "undefined" ||
		typeof AudioWorkletNode === "undefined"
	) {
		throw new Error(
			"Il microfono richiede un browser compatibile e una pagina HTTPS o locale.",
		);
	}
	const context = new AudioContext();
	let stream: MediaStream | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let fallback: ReturnType<typeof setTimeout> | undefined;
	let ended = false;
	let stopping = false;
	const chunks: Float32Array[] = [];
	let size = 0;

	function stopTracks() {
		for (const track of stream?.getTracks() ?? []) track.stop();
	}

	function dispose() {
		clearTimeout(timer);
		clearTimeout(fallback);
		stopTracks();
		void context.close().catch(() => undefined);
	}

	try {
		await Promise.race([
			Promise.all([
				context.resume(),
				navigator.mediaDevices
					.getUserMedia({ audio: { channelCount: 1, echoCancellation: true } })
					.then((media) => {
						stream = media;
						if (ended) stopTracks();
					}),
			]),
			new Promise<never>((_, reject) => {
				timer = setTimeout(
					() =>
						reject(
							new Error(
								"Il browser non ha risposto. Verifica il permesso del microfono e riprova.",
							),
						),
					20_000,
				);
			}),
		]);
		clearTimeout(timer);
		await context.audioWorklet.addModule("/agenda-voice-worklet.js");
		if (!stream) throw new Error("Microfono non disponibile.");
		const source = context.createMediaStreamSource(stream);
		const worklet = new AudioWorkletNode(context, "agenda-voice-recorder", {
			channelCount: 1,
			channelCountMode: "explicit",
		});

		function finish(keep: boolean) {
			if (ended) return;
			ended = true;
			dispose();
			const samples = new Float32Array(keep ? size : 0);
			let offset = 0;
			if (keep)
				for (const chunk of chunks) {
					samples.set(chunk, offset);
					offset += chunk.length;
				}
			chunks.length = 0;
			if (keep) complete(size ? encodeWav(samples, context.sampleRate) : null);
		}

		function stop() {
			if (stopping || ended) return;
			stopping = true;
			clearTimeout(timer);
			source.disconnect();
			stopTracks();
			worklet.port.postMessage("stop");
			fallback = setTimeout(() => finish(true), 400);
		}

		worklet.port.onmessage = ({ data }) => {
			if (ended) return;
			if (data === null) {
				finish(true);
				return;
			}
			if (!(data instanceof Float32Array)) return;
			const chunk = data.subarray(
				0,
				Math.max(0, Math.floor(context.sampleRate * audioLimit) - size),
			);
			chunks.push(chunk);
			size += chunk.length;
			if (size >= context.sampleRate * audioLimit) stop();
		};
		for (const track of stream.getTracks())
			track.addEventListener("ended", stop, { once: true });
		source.connect(worklet).connect(context.destination);
		timer = setTimeout(stop, audioLimit * 1000);
		return { stop, cancel: () => finish(false) };
	} catch (error) {
		ended = true;
		dispose();
		throw error;
	}
}
