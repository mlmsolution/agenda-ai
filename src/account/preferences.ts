export type Preferences = {
	work_start: string;
	work_end: string;
	work_days: number[];
	appointment_minutes: number;
	buffer_minutes: number;
	lunch_break: boolean;
	spoken_confirmation: boolean;
};

export function parsePreferences(form: FormData): Preferences | null {
	const start = String(form.get("work_start") ?? "");
	const end = String(form.get("work_end") ?? "");
	const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
	const days = form.getAll("work_days").map(Number);
	const duration = Number(form.get("appointment_minutes"));
	const buffer = Number(form.get("buffer_minutes"));
	if (
		!time.test(start) ||
		!time.test(end) ||
		end <= start ||
		!days.length ||
		days.length > 7 ||
		new Set(days).size !== days.length ||
		days.some((day) => !Number.isInteger(day) || day < 0 || day > 6) ||
		![15, 30, 45, 60, 90, 120].includes(duration) ||
		![0, 5, 10, 15, 30].includes(buffer)
	) {
		return null;
	}
	return {
		work_start: start,
		work_end: end,
		work_days: days,
		appointment_minutes: duration,
		buffer_minutes: buffer,
		lunch_break: form.get("lunch_break") === "on",
		spoken_confirmation: form.get("spoken_confirmation") === "on",
	};
}
