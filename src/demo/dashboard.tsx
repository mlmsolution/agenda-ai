"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { dateLabel, DEMO_DAY, eventsFor, timeLabel } from "./model";
import { EmptyDay, EventRow, ScreenHeading } from "./shared";
import { useDemo } from "./store";

export function Dashboard() {
	const { profile, events } = useDemo();
	const today = eventsFor(events, DEMO_DAY);
	const next = today[0];

	return (
		<>
			<ScreenHeading
				eyebrow="IL TUO SPAZIO"
				title={`Ciao, ${profile.name}.`}
				actions={
					<span className="date-chip">
						<Icon name="calendar" size={17} /> {dateLabel(DEMO_DAY)}
					</span>
				}
			>
				Ecco cosa ti aspetta nella giornata dimostrativa.
			</ScreenHeading>
			<div className="overview-grid">
				<section className="panel voice-card">
					<div className="voice-decoration" aria-hidden="true" />
					<div className="voice-content">
						<span className="badge violet">
							<Icon name="spark" size={14} /> ASSISTENTE AGENDA
						</span>
						<h2>Come posso aiutarti?</h2>
						<p>Chiedimi di organizzare un appuntamento.</p>
						<Link
							className="voice-orb"
							href="/demo/assistente"
							aria-label="Apri l’assistente vocale dimostrativo"
						>
							<Icon name="mic" size={34} />
						</Link>
						<Link className="voice-label" href="/demo/assistente">
							Prova l’assistente <Icon name="arrow" size={15} />
						</Link>
					</div>
				</section>
				<div className="overview-aside">
					<section className="panel next-card">
						<p className="eyebrow">
							<Icon name="clock" size={16} /> PROSSIMO IMPEGNO
						</p>
						{next ? (
							<>
								<p className="next-time">{timeLabel(next.start)}</p>
								<h2>{next.title}</h2>
								<p className="muted">
									{next.duration} minuti · {next.category}
								</p>
							</>
						) : (
							<p className="muted">Nessun impegno in programma.</p>
						)}
					</section>
					<section className="panel quota-card">
						<div className="section-line">
							<span>
								<Icon name="spark" size={18} /> Comandi mensili
							</span>
							<strong>
								{profile.used} / {profile.quota}
							</strong>
						</div>
						<progress
							aria-label="Comandi mensili simulati"
							value={Math.min(profile.used, profile.quota)}
							max={profile.quota}
						/>
						<p className="muted">
							{Math.max(0, profile.quota - profile.used)} comandi disponibili ·
							quota demo
						</p>
					</section>
				</div>
				<section className="panel agenda-card">
					<div className="section-line">
						<div>
							<p className="eyebrow">CALENDARIO</p>
							<h2>Appuntamenti di oggi</h2>
						</div>
						<Link className="text-link" href="/demo/calendario">
							Apri calendario <Icon name="arrow" size={17} />
						</Link>
					</div>
					{today.length ? (
						<div className="event-list">
							{today.map((event) => (
								<EventRow event={event} key={event.id} />
							))}
						</div>
					) : (
						<EmptyDay />
					)}
				</section>
				<div className="overview-aside">
					<section className="panel compact-card">
						<span className="feature-icon mint">
							<Icon name="spark" />
						</span>
						<h2>Prova un conflitto</h2>
						<p className="muted">
							Chiedi di fissare una revisione oggi alle 10:30 per vedere come
							vengono proposte le alternative.
						</p>
						<Link className="text-link" href="/demo/assistente">
							Vai all’assistente <Icon name="arrow" size={16} />
						</Link>
					</section>
					<section className="panel connection-card">
						<span className="feature-icon">
							<Icon name="calendar" size={19} />
						</span>
						<div>
							<h2>Google Calendar</h2>
							<p className="muted">Scollegato · modalità demo</p>
						</div>
					</section>
				</div>
			</div>
		</>
	);
}
