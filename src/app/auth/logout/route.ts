import { forbiddenOrigin, privateRedirect, validOrigin } from "@/auth/http";
import { cookies } from "next/headers";
import { cookieOptions, directCookie } from "@/auth/direct";
import { directMode } from "@/auth/mode";
import { clearSession, serverClient } from "@/auth/server";

export async function POST(request: Request) {
	if (!validOrigin(request)) return forbiddenOrigin();
	if (directMode()) {
		(await cookies()).set(directCookie, "", { ...cookieOptions(), maxAge: 0 });
		return privateRedirect("/accedi?stato=uscito");
	}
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
