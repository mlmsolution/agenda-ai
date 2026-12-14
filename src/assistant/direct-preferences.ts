import type { Preferences } from "@/account/preferences";

export const directPreferences: Preferences = {
	work_start: "09:00",
	work_end: "18:00",
	work_days: [1, 2, 3, 4, 5],
	appointment_minutes: 30,
	buffer_minutes: 0,
	lunch_break: true,
	spoken_confirmation: true,
};
