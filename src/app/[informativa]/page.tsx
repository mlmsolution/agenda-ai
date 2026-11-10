import Link from "next/link";
import { notFound } from "next/navigation";
import { Brand } from "@/components/brand";

export const dynamicParams = false;
export function generateStaticParams() {
	return [{ informativa: "privacy" }, { informativa: "termini" }];
}

export default async function InformationPage({
	params,
}: {
	params: Promise<{ informativa: string }>;
}) {
	const { informativa } = await params;
	if (informativa !== "privacy" && informativa !== "termini") notFound();

	const privacy = informativa === "privacy";
	return (
		<div className="wrap">
			<header className="site-header">
				<Brand />
			</header>
			<main className="information panel">
				<p className="eyebrow">ANTEPRIMA DIMOSTRATIVA</p>
				<h1>{privacy ? "Informativa privacy" : "Termini di utilizzo"}</h1>
				{privacy ? (
					<>
						<p>
							L’anteprima utilizza appuntamenti e profili inventati. I dati
							inseriti nei moduli restano in memoria nella scheda fino al
							ricaricamento. La scelta del tema è salvata sul dispositivo.
						</p>
						<p>
							Il microfono è simulato. L’anteprima non accede al tuo account
							Google, non registra audio e non invia i comandi a servizi di
							intelligenza artificiale.
						</p>
					</>
				) : (
					<>
						<p>
							Agenda AI è disponibile come anteprima dimostrativa. Conferme,
							modifiche del calendario, inviti e consumi sono simulati.
						</p>
						<p>
							Usa dati fittizi per provare i moduli. L’anteprima non attiva
							acquisti o abbonamenti.
						</p>
					</>
				)}
				<Link className="button subtle" href="/">
					Torna alla pagina iniziale
				</Link>
			</main>
		</div>
	);
}
