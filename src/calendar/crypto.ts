import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function seal<T>(data: T, key: Buffer, context: string) {
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", key, iv);
	cipher.setAAD(Buffer.from(context));
	return Buffer.concat([
		iv,
		cipher.update(JSON.stringify(data), "utf8"),
		cipher.final(),
		cipher.getAuthTag(),
	]).toString("base64url");
}

export function unseal<T>(value: string, key: Buffer, context: string): T {
	const bytes = Buffer.from(value, "base64url");
	const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
	decipher.setAAD(Buffer.from(context));
	decipher.setAuthTag(bytes.subarray(-16));
	return JSON.parse(
		Buffer.concat([
			decipher.update(bytes.subarray(12, -16)),
			decipher.final(),
		]).toString("utf8"),
	) as T;
}
