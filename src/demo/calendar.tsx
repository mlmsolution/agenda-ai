"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icon";
import {
	addDays,
	type Appointment,
	dateLabel,
	dayNames,
	DEMO_DAY,
	eventsFor,
	monthStart,
	shiftMonth,
	timeLabel,
	weekStart,
} from "./model";
import { EmptyDay, EventRow, ScreenHeading } from "./shared";
import { useDemo } from "./store";

const views = ["Giorno", "Settimana", "Mese"] as const;

export function Calendar() {
	const { events, removeAppointment } = useDemo();
	const [view, setView] = useState<(typeof views)[number]>("Settimana");
	const [day, setDay] = useState(DEMO_DAY);
	const [detail, setDetail] = useState<Appointment | null>(null);
	const [confirmDelete, setConfirmDelete] = useState(false);
	const from = weekStart(view === "Mese" ? monthStart(day) : day);
	const days = Array.from({ length: view === "Mese" ? 42 : 7 }, (_, index) =>
		addDays(from, index),
	);
	const selected = eventsFor(events, day);
	const period =
		view === "Mese"
			? dateLabel(day, "month")
			: view === "Settimana"
				? `${dateLabel(from, "short")} – ${dateLabel(addDays(from, 6), "short")}`
				: dateLabel(day);

	function selectDay(value: string) {
		setDay(value);
		setDetail(null);
		setConfirmDelete(false);
	}

	function move(direction: number) {
		selectDay(
			view === "Mese"
				? shiftMonth(day, direction)
				: addDays(day, direction * (view === "Settimana" ? 7 : 1)),
		);
	}

	return (
		<>
			<ScreenHeading
				eyebrow="ORGANIZZA LA TUA GIORNATA"
				title="Calendario"
				actions={
					<Link className="button primary" href="/demo/assistente">
						<Icon name="plus" size={18} /> Nuovo appuntamento
					</Link>
				}
			>
				Consulta gli appuntamenti della demo e naviga tra le date.
			</ScreenHeading>
			<section
				className="panel calendar-panel"
				aria-label="Calendario dimostrativo"
			>
				<div className="calendar-toolbar">
					<div className="calendar-period">
						<div className="button-pair">
							<button
								className="icon-button"
								type="button"
								onClick={() => move(-1)}
								aria-label="Periodo precedente"
							>
								<Icon name="prev" size={18} />
							</button>
							<button
								className="icon-button"
								type="button"
								onClick={() => move(1)}
								aria-label="Periodo successivo"
							>
								<Icon name="next" size={18} />
							</button>
						</div>
						<h2 aria-live="polite">{period}</h2>
					</div>
					<div className="calendar-controls">
						<button
							className="button subtle small-button"
							type="button"
							onClick={() => selectDay(DEMO_DAY)}
						>
							Oggi
						</button>
						<fieldset className="segmented">
							<legend className="sr-only">Vista calendario</legend>
							{views.map((mode) => (
								<button
									type="button"
									key={mode}
									aria-pressed={view === mode}
									onClick={() => setView(mode)}
								>
									{mode}
								</button>
							))}
						</fieldset>
					</div>
				</div>
				{view !== "Giorno" && (
					<div
						className={`calendar-grid ${view === "Mese" ? "month-grid" : "week-grid"}`}
					>
						{dayNames.map((name) => (
							<div key={name} className="weekday">
								{name}
							</div>
						))}
						{days.map((value) => {
							const matches = eventsFor(events, value);
							return (
								<button
									type="button"
									key={value}
									className={`day-cell ${value.slice(0, 7) !== day.slice(0, 7) && view === "Mese" ? "other-month" : ""}`}
									onClick={() => selectDay(value)}
									aria-pressed={day === value}
									aria-label={`${dateLabel(value)}, ${matches.length} ${matches.length === 1 ? "appuntamento" : "appuntamenti"}`}
								>
									<span className="day-number">{Number(value.slice(-2))}</span>
									<span className="day-dots" aria-hidden="true">
										{matches.slice(0, 3).map((event) => (
											<span key={event.id} />
										))}
									</span>
									{view === "Settimana" && (
										<span className="week-events" aria-hidden="true">
											{matches.map((event) => (
												<span key={event.id}>
													{timeLabel(event.start)} · {event.title}
												</span>
											))}
										</span>
									)}
								</button>
							);
						})}
					</div>
				)}
				<div className="calendar-agenda">
					<div className="section-line">
						<h3>{dateLabel(day)}</h3>
						<span className="badge">
							{selected.length}{" "}
							{selected.length === 1 ? "appuntamento" : "appuntamenti"}
						</span>
					</div>
					{selected.length ? (
						<div className="event-list">
							{selected.map((event) => (
								<EventRow
									key={event.id}
									event={event}
									onSelect={() => {
										setDetail(event);
										setConfirmDelete(false);
									}}
								/>
							))}
						</div>
					) : (
						<EmptyDay />
					)}
				</div>
			</section>
			{detail && (
				<section
					className="panel detail-panel"
					aria-label="Dettagli appuntamento"
					aria-live="polite"
				>
					<div className="section-line">
						<div>
							<p className="eyebrow">DETTAGLI</p>
							<h2>{detail.title}</h2>
						</div>
						<button
							type="button"
							className="button subtle"
							onClick={() => setDetail(null)}
						>
							Chiudi
						</button>
					</div>
					<p className="muted">
						{dateLabel(detail.day)} · {timeLabel(detail.start)} –{" "}
						{timeLabel(detail.start + detail.duration)} · {detail.category}
					</p>
					{confirmDelete ? (
						<div className="detail-actions">
							<p>Vuoi eliminare l’appuntamento dimostrativo?</p>
							<button
								className="button danger"
								type="button"
								onClick={() => {
									removeAppointment(detail.id);
									setDetail(null);
								}}
							>
								Conferma eliminazione
							</button>
							<button
								className="button subtle"
								type="button"
								onClick={() => setConfirmDelete(false)}
							>
								Annulla
							</button>
						</div>
					) : (
						<button
							className="button subtle"
							type="button"
							onClick={() => setConfirmDelete(true)}
						>
							Elimina appuntamento
						</button>
					)}
				</section>
			)}
		</>
	);
}
