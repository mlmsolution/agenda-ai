import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { type Appointment, timeLabel } from "./model";

export function ScreenHeading({
	eyebrow,
	title,
	children,
	actions,
}: {
	eyebrow: string;
	title: string;
	children?: ReactNode;
	actions?: ReactNode;
}) {
	return (
		<div className="screen-heading">
			<div>
				<p className="eyebrow">{eyebrow}</p>
				<h1>{title}</h1>
				{children && <p className="screen-intro">{children}</p>}
			</div>
			{actions && <div className="screen-actions">{actions}</div>}
		</div>
	);
}

export function EventRow({
	event,
	onSelect,
}: {
	event: Appointment;
	onSelect?: () => void;
}) {
	const content = (
		<>
			<span className="event-time">
				{timeLabel(event.start)}
				<small>{timeLabel(event.start + event.duration)}</small>
			</span>
			<span
				className={`event-line ${event.category === "Personale" ? "mint" : ""}`}
			/>
			<span className="event-info">
				<strong>{event.title}</strong>
				<small>
					{event.category} · {event.duration} min
				</small>
			</span>
			{onSelect && <Icon name="next" size={17} />}
		</>
	);
	return onSelect ? (
		<button
			className="event-row event-interactive"
			type="button"
			onClick={onSelect}
		>
			{content}
		</button>
	) : (
		<div className="event-row">{content}</div>
	);
}

export function EmptyDay() {
	return (
		<div className="empty-state">
			<Icon name="calendar" size={25} />
			<strong>Nessun appuntamento</strong>
			<p>La giornata dimostrativa è libera.</p>
		</div>
	);
}
