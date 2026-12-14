import "server-only";
import { cookies } from "next/headers";
import { seal, unseal } from "@/calendar/crypto";
import { googleConfig } from "@/calendar/google";
import { appOrigin } from "./client";
import { directMode } from "./mode";

export const directCookie = "agenda-direct";
export type DirectSession = {
	id: string;
	email: string;
	access: string;
	expires: number;
};
export const directAllowed = (email: string) =>
	(process.env.AGENDA_ALLOWED_EMAILS ?? "")
		.split(",")
		.some(
			(item) => item.trim().toLowerCase() === email.toLowerCase() && !!email,
		);

export const cookieOptions = () => ({
	path: "/",
	httpOnly: true,
	sameSite: "lax" as const,
	secure: appOrigin().startsWith("https:"),
});

export async function directAccount() {
	if (!directMode()) return null;
	try {
		const token = (await cookies()).get(directCookie)?.value;
		if (!token) return null;
		const session = unseal<DirectSession>(
			token,
			googleConfig().key,
			directCookie,
		);
		if (session.expires <= Date.now() || !directAllowed(session.email))
			return null;
		return { client: null, profile: { id: session.id }, direct: session };
	} catch {
		return null;
	}
}

export async function saveDirect(session: DirectSession) {
	(await cookies()).set(
		directCookie,
		seal(session, googleConfig().key, directCookie),
		{
			...cookieOptions(),
			maxAge: Math.max(0, Math.floor((session.expires - Date.now()) / 1000)),
		},
	);
}
