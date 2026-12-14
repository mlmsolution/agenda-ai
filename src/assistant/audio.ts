export const sampleRate = 16_000;
export const audioLimit = 60;
export const wavLimit = 44 + sampleRate * 2 * audioLimit;

export function wavDuration(bytes: Uint8Array) {
	if (
		bytes.byteLength < 46 ||
		bytes.byteLength > wavLimit ||
		bytes.byteLength % 2
	)
		return null;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const signature = (offset: number, expected: string) =>
		[...expected].every(
			(letter, index) => bytes[offset + index] === letter.charCodeAt(0),
		);
	if (
		!signature(0, "RIFF") ||
		!signature(8, "WAVEfmt ") ||
		!signature(36, "data")
	)
		return null;
	if (
		view.getUint32(4, true) !== bytes.length - 8 ||
		view.getUint32(16, true) !== 16 ||
		view.getUint16(20, true) !== 1 ||
		view.getUint16(22, true) !== 1 ||
		view.getUint32(24, true) !== sampleRate ||
		view.getUint32(28, true) !== sampleRate * 2 ||
		view.getUint16(32, true) !== 2 ||
		view.getUint16(34, true) !== 16 ||
		view.getUint32(40, true) !== bytes.length - 44
	)
		return null;
	return (bytes.length - 44) / (sampleRate * 2);
}

export function encodeWav(samples: Float32Array, inputRate: number) {
	const count = Math.min(
		sampleRate * audioLimit,
		Math.floor((samples.length * sampleRate) / inputRate),
	);
	const data = new ArrayBuffer(44 + count * 2);
	const view = new DataView(data);
	const write = (offset: number, value: string) => {
		for (let index = 0; index < value.length; index++) {
			view.setUint8(offset + index, value.charCodeAt(index));
		}
	};
	write(0, "RIFF");
	write(8, "WAVEfmt ");
	write(36, "data");
	view.setUint32(4, data.byteLength - 8, true);
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	view.setUint32(40, count * 2, true);
	for (let index = 0; index < count; index++) {
		const start = Math.floor((index * inputRate) / sampleRate);
		const end = Math.max(
			start + 1,
			Math.floor(((index + 1) * inputRate) / sampleRate),
		);
		let total = 0;
		for (let position = start; position < end; position++)
			total += samples[position];
		const value = Math.max(-1, Math.min(1, total / (end - start)));
		view.setInt16(
			44 + index * 2,
			Math.round(value * (value < 0 ? 32768 : 32767)),
			true,
		);
	}
	return data;
}
