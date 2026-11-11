import { forbiddenOrigin, privateRedirect, validOrigin } from "@/auth/http";
import { clearSession, serverClient } from "@/auth/server";

export async function POST(request: Request) {
	if (!validOrigin(request)) return forbiddenOrigin();
	const client = await serverClient(true);
	try {
		await client?.auth.signOut({ scope: "local" });
	} catch {
		// Anche se Auth non risponde, la sessione del browser viene rimossa.
	} finally {
		await clearSession();
	}
	return privateRedirect("/accedi?stato=uscito");
}
