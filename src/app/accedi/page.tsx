import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { directMode } from "@/auth/mode";
import { Icon } from "@/components/icon";

export const metadata: Metadata = {
	title: "Accedi | Agenda AI",
	robots: { index: false, follow: false },
};

const notices: Record<string, string> = {
	autorizzazione:
		"Google non ha completato lo scambio dell’autorizzazione. Riprova l’accesso.",
	identita:
		"Non è stato possibile verificare l’identità Google. Riprova l’accesso.",
	sessione:
		"Non è stato possibile preparare la sessione sicura. Riprova tra poco.",
	configurazione:
		"L’accesso Google sarà disponibile dopo la configurazione dei servizi della beta.",
	negato:
		"L’accesso non è stato autorizzato. Controlla di aver scelto l’account Google invitato.",
	accesso:
		"Non è stato possibile completare l’accesso. Riprova dalla pagina di login.",
	uscito: "Hai chiuso la sessione.",
};

export default async function Login({
	searchParams,
}: {
	searchParams: Promise<{ stato?: string | string[] }>;
}) {
	const { stato } = await searchParams;
	const notice =
		typeof stato === "string" && Object.hasOwn(notices, stato)
			? notices[stato]
			: undefined;
	return (
		<div className="wrap">
			<header className="site-header">
				<Brand />
			</header>
			<main className="information panel">
				<p className="eyebrow">BETA PRIVATA</p>
				<h1>Accedi ad Agenda AI</h1>
				<p>Usa l’account Google che hai ricevuto nell’invito alla beta.</p>
				{notice && (
					<p className="form-feedback" role="status">
						{notice}
					</p>
				)}
				<div className="hero-actions">
					<form
						action={directMode() ? "/auth/diretta" : "/auth/google"}
						method="post"
					>
						<button className="button primary" type="submit">
							Accedi con Google <Icon name="arrow" size={17} />
						</button>
					</form>
					<Link className="button subtle" href="/demo">
						Prova la demo
					</Link>
				</div>
			</main>
		</div>
	);
}
