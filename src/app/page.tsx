import Link from "next/link";
import { Brand } from "@/components/brand";
import { Icon, type IconName } from "@/components/icon";
import { ThemeToggle } from "@/components/preferences-theme";

const features: { icon: IconName; title: string; description: string }[] = [
	{
		icon: "mic",
		title: "Dillo a voce",
		description:
			"Detta un appuntamento come lo diresti a una persona. Puoi anche scriverlo e correggerlo prima della conferma.",
	},
	{
		icon: "calendar",
		title: "Trova lo spazio",
		description:
			"Se un impegno si sovrappone, Agenda AI ti mostra fino a tre orari alternativi da cui scegliere.",
	},
	{
		icon: "check",
		title: "Decidi tu",
		description:
			"Controlla il riepilogo e conferma quando è tutto giusto. Le modifiche partono dalla tua approvazione.",
	},
];

export default function Home() {
	return (
		<>
			<header className="site-header wrap">
				<Brand />
				<nav aria-label="Navigazione principale" className="site-nav">
					<a href="#come-funziona">Come funziona</a>
					<a href="#beta">Beta privata</a>
				</nav>
				<div className="header-actions">
					<ThemeToggle />
					<Link className="text-link" href="/accedi">
						Accedi
					</Link>
					<Link className="button subtle header-demo" href="/demo">
						Demo <Icon name="diagonal" size={16} />
					</Link>
				</div>
			</header>

			<main className="wrap">
				<section className="landing-hero" aria-labelledby="titolo">
					<div className="hero-copy">
						<span className="badge">
							<span className="status-dot" /> IN SVILUPPO · BETA PRIVATA
						</span>
						<h1 id="titolo">
							La tua agenda, <span>organizzata con la voce.</span>
						</h1>
						<p>
							Parla, organizza i tuoi appuntamenti ed evita le sovrapposizioni.
							Agenda AI pensa al resto.
						</p>
						<div className="hero-actions">
							<Link className="button primary" href="/demo">
								Prova la demo <Icon name="arrow" size={18} />
							</Link>
							<a className="button subtle" href="#come-funziona">
								Scopri come funziona
							</a>
						</div>
						<div className="hero-note">
							<Icon name="shield" size={16} /> Anteprima con dati di esempio,
							senza accesso.
						</div>
					</div>

					<div className="product-stage">
						<div className="stage-orbit stage-orbit-one" />
						<div className="stage-orbit stage-orbit-two" />
						<div className="product-preview">
							<div className="preview-header">
								<div className="preview-app">
									<span className="brand-mark small">
										<Icon name="brand" size={17} />
									</span>
									<span>Agenda AI</span>
								</div>
								<span className="preview-label">ANTEPRIMA</span>
							</div>
							<div className="preview-core">
								<div className="preview-command">
									<Icon name="mic" size={15} /> «Prenota una revisione alle
									dieci e mezza»
								</div>
								<div className="preview-wave" aria-hidden="true">
									<i />
									<i />
									<i />
									<i />
									<i />
									<i />
									<i />
									<i />
									<i />
									<i />
									<i />
									<i />
									<i />
								</div>
								<div className="preview-status">
									<span className="status-dot" /> Due impegni si sovrappongono
								</div>
							</div>
							<div className="preview-event">
								<span className="preview-event-icon">
									<Icon name="calendar" size={19} />
								</span>
								<div>
									<strong>Revisione preventivo</strong>
									<small>Oggi · durata 60 minuti</small>
								</div>
								<span className="preview-conflict">Conflitto</span>
							</div>
							<div className="preview-slots">
								<span>
									<Icon name="clock" size={14} /> 09:30
								</span>
								<span className="picked">
									<Icon name="check" size={14} /> 11:30
								</span>
								<span>
									<Icon name="clock" size={14} /> 12:00
								</span>
							</div>
						</div>
						<span className="floating-spark" aria-hidden="true">
							<Icon name="spark" size={24} />
						</span>
					</div>
				</section>

				<section id="come-funziona" className="landing-features">
					<p className="eyebrow">COME FUNZIONA</p>
					<h2>Un appuntamento in tre passaggi.</h2>
					<div className="feature-grid">
						{features.map((feature, index) => (
							<article className="feature-card" key={feature.title}>
								<div className="feature-top">
									<span className="feature-icon">
										<Icon name={feature.icon} />
									</span>
									<span>0{index + 1}</span>
								</div>
								<h3>{feature.title}</h3>
								<p>{feature.description}</p>
							</article>
						))}
					</div>
				</section>

				<section id="beta" className="beta-card">
					<div>
						<p className="eyebrow">BETA PRIVATA</p>
						<h2>Esplora Agenda AI in anteprima.</h2>
						<p>
							Prova calendario, assistente e impostazioni con esempi. Gli utenti
							invitati possono accedere alla beta con il proprio account Google.
						</p>
					</div>
					<Link className="button primary" href="/demo">
						Apri l’anteprima <Icon name="arrow" size={18} />
					</Link>
				</section>
			</main>

			<footer className="site-footer wrap">
				<Brand />
				<p>© Agenda AI · Beta 0.1 in sviluppo</p>
				<div>
					<Link href="/privacy">Informativa privacy</Link>
					<Link href="/termini">Termini di utilizzo</Link>
				</div>
			</footer>
		</>
	);
}
