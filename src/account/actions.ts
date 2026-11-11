"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { appOrigin } from "@/auth/client";
import { requireAccount, requireAdmin } from "@/auth/server";
import { parsePreferences } from "./preferences";

export type Feedback = { message: string };

async function sameOrigin() {
	return (await headers()).get("origin") === appOrigin();
}

export async function savePreferences(
	_previous: Feedback,
	form: FormData,
): Promise<Feedback> {
	const { client, profile } = await requireAccount();
	if (!(await sameOrigin()))
		return { message: "Origine della richiesta non consentita." };
	const values = parsePreferences(form);
	if (!values)
		return { message: "Controlla gli orari, i giorni lavorativi e la durata." };

	const { data, error } = await client
		.from("preferences")
		.update(values)
		.eq("user_id", profile.id)
		.select("user_id");
	if (error || data?.length !== 1)
		return { message: "Non è stato possibile salvare le preferenze. Riprova." };
	revalidatePath("/agenda/impostazioni");
	return { message: "Preferenze salvate." };
}

export async function inviteUser(
	_previous: Feedback,
	form: FormData,
): Promise<Feedback> {
	const { client } = await requireAdmin();
	if (!(await sameOrigin()))
		return { message: "Origine della richiesta non consentita." };
	const email = String(form.get("email") ?? "")
		.trim()
		.toLowerCase();
	if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
		return { message: "Inserisci un indirizzo email valido." };
	const { data, error } = await client.rpc("agenda_admin_invite_user", {
		invited_email: email,
	});
	if (error)
		return {
			message:
				"Invito non aggiunto. Verifica il limite di due account autorizzati.",
		};
	revalidatePath("/agenda/amministrazione");
	return {
		message: data
			? "Account autorizzato. Comunica al destinatario il link della beta."
			: "L’account è già autorizzato.",
	};
}

export async function updateUser(
	_previous: Feedback,
	form: FormData,
): Promise<Feedback> {
	const { client } = await requireAdmin();
	if (!(await sameOrigin()))
		return { message: "Origine della richiesta non consentita." };
	const id = String(form.get("user_id") ?? "");
	const quota = Number(form.get("monthly_commands"));
	if (
		!/^[0-9a-f-]{36}$/i.test(id) ||
		!Number.isInteger(quota) ||
		quota < 0 ||
		quota > 1000
	)
		return { message: "Quota non valida." };
	const { data, error } = await client.rpc("agenda_admin_update_user", {
		member_id: id,
		enabled: form.get("active") === "on",
		monthly_limit: quota,
	});
	if (error || !data)
		return { message: "Non è stato possibile aggiornare l’utente." };
	revalidatePath("/agenda/amministrazione");
	return { message: "Utente aggiornato." };
}
