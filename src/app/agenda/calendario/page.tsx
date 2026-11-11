import { requireAccount } from "@/auth/server";
import { CalendarPanel } from "@/calendar/panel";

export default async function PersonalCalendar() {
	await requireAccount();
	return (
		<>
			<div className="screen-heading">
				<div>
					<h1>Calendario</h1>
					<p className="screen-intro">
						Appuntamenti di Google Calendar · Europe/Rome
					</p>
				</div>
			</div>
			<CalendarPanel />
		</>
	);
}
