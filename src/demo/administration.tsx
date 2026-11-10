"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { Icon } from "@/components/icon";
import { ScreenHeading } from "./shared";
import { useDemo } from "./store";

const dollars = new Intl.NumberFormat("it-IT", {
	style: "currency",
	currency: "USD",
});
const bars = [10, 34, 22, 50, 35, 65, 82];
const labels = ["Mer", "Gio", "Ven", "Sab", "Dom", "Lun", "Mar"];

export function Administration() {
	const {
		profile,
		members,
		updateMember,
		invites,
		addInvite,
		budget,
		setBudget,
		paused,
		setPaused,
	} = useDemo();
	const [limit, setLimit] = useState(String(budget));
	const [email, setEmail] = useState("");
	const [notice, setNotice] = useState("");
	const commands = members.reduce((total, member) => total + member.used, 0);
	const spent = commands * 0.005;

	function invite(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const address = email.trim().toLowerCase();
		if (!/^[^@\s]+@example\.(?:com|org|net)$/.test(address)) {
			setNotice(
				"Per la demo usa un indirizzo fittizio con dominio example.com, example.org o example.net.",
			);
			return;
		}
		if (invites.includes(address)) {
			setNotice("Questo invito di esempio è già presente.");
			return;
		}
		addInvite(address);
		setEmail("");
		setNotice("Invito dimostrativo aggiunto.");
	}

	if (profile.role !== "ADMIN")
		return (
			<>
				<ScreenHeading eyebrow="AREA RISERVATA" title="Accesso riservato">
					Questa schermata di esempio è visibile dal profilo amministratore.
				</ScreenHeading>
				<Link className="button subtle" href="/demo">
					Torna al riepilogo
				</Link>
			</>
		);

	return (
		<>
			<ScreenHeading eyebrow="GESTIONE DELLA BETA" title="Amministrazione">
				<span>
					Controlla profili, quote e consumo simulato dell’assistente.
				</span>
			</ScreenHeading>
			<div className="stats-grid">
				<section className="panel stat-card">
					<Icon name="users" />
					<p>Profili attivi</p>
					<strong>
						{members.filter((member) => member.active).length}{" "}
						<small>/ {members.length}</small>
					</strong>
				</section>
				<section className="panel stat-card">
					<Icon name="spark" />
					<p>Comandi del mese</p>
					<strong>{commands}</strong>
				</section>
				<section className="panel stat-card">
					<Icon name="chart" />
					<p>Costo simulato</p>
					<strong>{dollars.format(spent)}</strong>
				</section>
				<section className="panel stat-card">
					<Icon name="shield" />
					<p>Budget residuo</p>
					<strong>{dollars.format(Math.max(0, budget - spent))}</strong>
				</section>
			</div>
			<div className="settings-grid admin-grid">
				<section className="panel settings-panel">
					<div className="section-line">
						<div>
							<p className="eyebrow">ULTIMI 7 GIORNI</p>
							<h2>Andamento dei consumi</h2>
						</div>
						<span className="badge">ESEMPIO</span>
					</div>
					<div
						className="usage-chart"
						role="img"
						aria-label="Esempio di consumo negli ultimi sette giorni"
					>
						{bars.map((height, index) => (
							<div className="chart-column" key={labels[index]}>
								<div className="chart-track">
									<span style={{ height: `${height}%` }} aria-hidden="true" />
								</div>
								<span>{labels[index]}</span>
							</div>
						))}
					</div>
				</section>
				<section className="panel settings-panel">
					<p className="eyebrow">PROTEZIONI</p>
					<h2>Budget e disponibilità</h2>
					<form
						className="budget-form"
						onSubmit={(event) => {
							event.preventDefault();
							setBudget(Number(limit));
							setNotice("Limite dimostrativo aggiornato.");
						}}
					>
						<label>
							Limite mensile in USD
							<input
								type="number"
								min="0"
								max="1000"
								step="0.01"
								required
								value={limit}
								onChange={(event) => setLimit(event.target.value)}
							/>
						</label>
						<button className="button subtle" type="submit">
							Aggiorna limite
						</button>
					</form>
					<label className="check-row">
						<input
							type="checkbox"
							checked={paused}
							onChange={(event) => setPaused(event.target.checked)}
						/>
						<span>Sospendi i comandi dimostrativi</span>
					</label>
					<div className="setting-row">
						<span>Google Calendar</span>
						<strong>Scollegato</strong>
					</div>
					<div className="setting-row">
						<span>OpenAI API</span>
						<strong>Simulazione</strong>
					</div>
					<div className="setting-row">
						<span>Errori registrati</span>
						<strong>0 nella demo</strong>
					</div>
				</section>
			</div>
			<section className="panel settings-panel members-panel">
				<div className="panel-heading">
					<span className="feature-icon">
						<Icon name="users" />
					</span>
					<div>
						<h2>Gestione utenti</h2>
						<p className="muted">
							I profili di esempio hanno calendari e quote separati.
						</p>
					</div>
				</div>
				<div className="members-list">
					{members.map((member) => (
						<div className="member-row" key={member.id}>
							<div className="member-name">
								<span className="avatar">{member.initials}</span>
								<span>
									<strong>{member.name}</strong>
									<small>
										{member.role === "ADMIN" ? "Amministratore" : "Utente"}
									</small>
								</span>
							</div>
							<span className="badge">
								{member.active ? "ATTIVO" : "DISATTIVATO"}
							</span>
							<label>
								Quota mensile
								<input
									type="number"
									min="1"
									max="1000"
									value={member.quota}
									onChange={(event) => {
										const quota = Number(event.target.value);
										if (Number.isInteger(quota) && quota >= 1 && quota <= 1000)
											updateMember(member.id, { quota });
									}}
								/>
							</label>
							<button
								type="button"
								className="button subtle small-button"
								disabled={member.id === profile.id}
								onClick={() =>
									updateMember(member.id, { active: !member.active })
								}
							>
								{member.active ? "Disattiva" : "Abilita"}
							</button>
						</div>
					))}
				</div>
				<form className="invite-form" onSubmit={invite}>
					<label>
						Indirizzo email dimostrativo
						<input
							type="email"
							value={email}
							onChange={(event) => setEmail(event.target.value)}
							placeholder="esempio@example.com"
							required
						/>
					</label>
					<button type="submit" className="button primary">
						<Icon name="plus" size={17} /> Simula invito
					</button>
				</form>
				{notice && (
					<p className="form-feedback" role="status">
						{notice}
					</p>
				)}
				{invites.length > 0 && (
					<ul className="invite-list" aria-label="Inviti dimostrativi">
						{invites.map((address) => (
							<li key={address}>{address} · in attesa</li>
						))}
					</ul>
				)}
			</section>
		</>
	);
}
