"use client";

import { useActionState } from "react";
import { inviteUser, savePreferences, updateUser } from "./actions";
import type { Preferences } from "./preferences";

const days = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

export function PreferencesForm({ preferences }: { preferences: Preferences }) {
	const [state, action, pending] = useActionState(savePreferences, {
		message: "",
	});
	return (
		<form action={action}>
			<div className="form-grid">
				<label>
					Inizio giornata
					<input
						type="time"
						name="work_start"
						required
						defaultValue={preferences.work_start.slice(0, 5)}
					/>
				</label>
				<label>
					Fine giornata
					<input
						type="time"
						name="work_end"
						required
						defaultValue={preferences.work_end.slice(0, 5)}
					/>
				</label>
				<label>
					Durata predefinita
					<select
						name="appointment_minutes"
						defaultValue={preferences.appointment_minutes}
					>
						{[15, 30, 45, 60, 90, 120].map((value) => (
							<option key={value} value={value}>
								{value} minuti
							</option>
						))}
					</select>
				</label>
				<label>
					Margine tra impegni
					<select
						name="buffer_minutes"
						defaultValue={preferences.buffer_minutes}
					>
						{[0, 5, 10, 15, 30].map((value) => (
							<option key={value} value={value}>
								{value} minuti
							</option>
						))}
					</select>
				</label>
			</div>
			<fieldset className="work-days">
				<legend>Giorni lavorativi</legend>
				<div>
					{days.map((name, index) => {
						const value = (index + 1) % 7;
						return (
							<label className="check-row" key={name}>
								<input
									type="checkbox"
									name="work_days"
									value={value}
									defaultChecked={preferences.work_days.includes(value)}
								/>
								{name}
							</label>
						);
					})}
				</div>
			</fieldset>
			<label className="check-row">
				<input
					name="lunch_break"
					type="checkbox"
					defaultChecked={preferences.lunch_break}
				/>
				Pausa pranzo · 13:00–14:00
			</label>
			<label className="check-row">
				<input
					name="spoken_confirmation"
					type="checkbox"
					defaultChecked={preferences.spoken_confirmation}
				/>
				Risposta vocale in italiano
			</label>
			<button type="submit" className="button primary" disabled={pending}>
				{pending ? "Salvataggio…" : "Salva preferenze"}
			</button>
			<p className="form-feedback" role="status">
				{state.message}
			</p>
		</form>
	);
}

export function InviteForm() {
	const [state, action, pending] = useActionState(inviteUser, { message: "" });
	return (
		<form action={action} className="settings-panel">
			<label>
				Email dell’account Google da autorizzare
				<input
					type="email"
					name="email"
					maxLength={254}
					required
					autoComplete="off"
				/>
			</label>
			<button className="button primary" type="submit" disabled={pending}>
				{pending ? "Autorizzazione…" : "Autorizza utente"}
			</button>
			<p className="form-feedback" role="status">
				{state.message}
			</p>
		</form>
	);
}

export type Member = {
	email: string;
	user_id: string | null;
	role: "ADMIN" | "USER";
	active: boolean | null;
	monthly_commands: number | null;
};

export function MemberForm({ member }: { member: Member }) {
	const [state, action, pending] = useActionState(updateUser, { message: "" });
	if (!member.user_id || member.role === "ADMIN")
		return (
			<div className="settings-panel">
				<strong>{member.email}</strong>
				<p className="muted">
					{member.role === "ADMIN"
						? "Amministratore"
						: "Invito in attesa del primo accesso"}
				</p>
			</div>
		);
	return (
		<form className="settings-panel" action={action}>
			<strong>{member.email}</strong>
			<input type="hidden" name="user_id" value={member.user_id} />
			<div className="budget-form">
				<label>
					Quota mensile
					<input
						name="monthly_commands"
						type="number"
						min="0"
						max="100"
						required
						defaultValue={Math.min(member.monthly_commands ?? 100, 100)}
					/>
				</label>
				<label className="check-row">
					<input
						name="active"
						type="checkbox"
						defaultChecked={Boolean(member.active)}
					/>
					Account attivo
				</label>
				<button className="button subtle" type="submit" disabled={pending}>
					Salva utente
				</button>
			</div>
			<p className="form-feedback" role="status">
				{state.message}
			</p>
		</form>
	);
}
