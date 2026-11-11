import { privateRedirect } from "@/auth/http";
import { clearSession, serverClient } from "@/auth/server";

export async function GET(request: Request) {
	const params = new URL(request.url).searchParams;
	const code = params.get("code");
	if (!code)
		return privateRedirect(
			`/accedi?stato=${params.get("error") ? "negato" : "accesso"}`,
		);

	const client = await serverClient(true);
	if (!client) return privateRedirect("/accedi?stato=configurazione");

	const session = await client.auth.exchangeCodeForSession(code);
	if (session.error) return privateRedirect("/accedi?stato=accesso");

	const membership = await client.rpc("agenda_claim_invite");
	if (membership.data !== true || membership.error) {
		try {
			await client.auth.signOut({ scope: "local" });
		} finally {
			await clearSession();
		}
		return privateRedirect(
			membership.error ? "/accedi?stato=accesso" : "/accedi?stato=negato",
		);
	}
	return privateRedirect("/agenda");
}
