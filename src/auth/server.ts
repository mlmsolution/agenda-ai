import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { directMode } from "./mode";
import { appOrigin, createAgendaClient, sessionCookie } from "./client";

export async function serverClient(writable = false) {
	if (directMode()) return null;
	const jar = await cookies();
	return createAgendaClient({
		getAll: () => jar.getAll(),
		setAll: (updates) => {
			if (writable) {
				for (const { name, value, options } of updates)
					jar.set(name, value, options);
			}
		},
	});
}

export async function clearSession() {
	const jar = await cookies();
	for (const { name } of jar.getAll()) {
		if (
			name === sessionCookie ||
			name.startsWith(`${sessionCookie}.`) ||
			name.startsWith(`${sessionCookie}-code-verifier`)
		) {
			jar.set(name, "", {
				path: "/",
				httpOnly: true,
				sameSite: "lax",
				secure: appOrigin().startsWith("https:"),
				maxAge: 0,
			});
		}
	}
}

type Profile = { id: string; display_name: string; role: "ADMIN" | "USER" };

export const account = cache(async () => {
	const client = await serverClient();
	if (!client) return null;
	const { data } = await client.auth.getClaims();
	const id = data?.claims.sub;
	if (!id) return null;

	const profile = await client
		.from("profiles")
		.select("id,display_name,role")
		.eq("id", id)
		.maybeSingle<Profile>();
	if (!profile.data) return null;
	return { client, profile: profile.data };
});

export async function requireAccount() {
	const result = await account();
	if (!result) redirect(directMode() ? "/agenda-diretta" : "/accedi");
	return result;
}

export async function requireAdmin() {
	const result = await requireAccount();
	if (result.profile.role !== "ADMIN") redirect("/agenda");
	return result;
}
