import { beginDirect } from "@/auth/direct-oauth";
import { forbiddenOrigin, privateRedirect, validOrigin } from "@/auth/http";
import { directMode } from "@/auth/mode";

export async function POST(request: Request) {
	if (!validOrigin(request)) return forbiddenOrigin();
	if (!directMode()) return privateRedirect("/accedi");
	return beginDirect();
}
