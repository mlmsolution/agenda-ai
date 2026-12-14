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
				<p className="eyebrow">BETA PRIVATA E DEMO PUBBLICA</p>
				<h1>{privacy ? "Informativa privacy" : "Termini di utilizzo"}</h1>
				{privacy ? (
					<>
						<p>
							La demo pubblica utilizza appuntamenti e profili inventati. I dati
							inseriti nei moduli restano in memoria nella scheda fino al
							ricaricamento. La scelta del tema è salvata sul dispositivo.
						</p>
						<p>
							Nella demo il microfono è simulato. La demo non accede al tuo
							account Google, non registra audio e non invia i comandi a servizi
							di intelligenza artificiale.
						</p>
						<p>
							La beta privata usa Google per identificare gli account invitati e
							Supabase per gestire accessi, profili, preferenze e quote. Il
							progetto Supabase è ospitato in Europa. La sessione usa cookie
							necessari all’accesso. Il consenso a Google Calendar è separato e
							può essere revocato dalle impostazioni.
						</p>
						<p>
							Dopo il collegamento, Agenda AI legge i calendari di tua proprietà
							e usa gli appuntamenti per mostrare l’agenda e verificare gli
							orari. Le modifiche confermate vengono inviate a Google Calendar.
							I token sono cifrati in Supabase. Gli appuntamenti non vengono
							salvati nel database applicativo o nella cache offline.
						</p>
						<p>
							Per richiedere la cancellazione del profilo e dei dati
							applicativi, contatta il gestore attraverso il canale con cui hai
							ricevuto l’invito.
						</p>
						<p>
							Quando l’assistente è attivo, OpenAI elabora l’audio che scegli di
							trascrivere e il testo che invii come richiesta. Agenda AI non
							salva audio o trascrizioni nel proprio database. Registra il
							numero di comandi e il costo stimato. La lettura vocale usa, se
							disponibile, una voce italiana locale del dispositivo.
						</p>
					</>
				) : (
					<>
						<p>
							Agenda AI comprende una demo pubblica e una beta privata in
							sviluppo. Nella demo, appuntamenti, inviti e consumi sono
							simulati. Nella beta, l’accesso è riservato agli account Google
							autorizzati dal gestore.
						</p>
						<p>
							Usa dati fittizi per provare i moduli dimostrativi. La beta non
							attiva acquisti o abbonamenti.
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
