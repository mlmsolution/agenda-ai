"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import {
	type Appointment,
	defaultPreferences,
	type DemoProfile,
	type Draft,
	initialEvents,
	type Preferences,
	profiles,
} from "./model";

function useDemoState() {
	const [profileId, setProfile] = useState(profiles[0].id);
	const [members, setMembers] = useState(profiles);
	const [appointments, setAppointments] = useState(initialEvents);
	const [preferencesByProfile, setPreferencesByProfile] = useState<
		Record<string, Preferences>
	>({});
	const [invites, setInvites] = useState<string[]>([]);
	const [paused, setPaused] = useState(false);
	const [budget, setBudget] = useState(5);
	const profile =
		members.find((member) => member.id === profileId) ?? members[0];
	const events = appointments[profile.id] ?? [];
	const preferences = preferencesByProfile[profile.id] ?? defaultPreferences;

	function addAppointment(draft: Draft) {
		const appointment = { ...draft, id: crypto.randomUUID() };
		setAppointments((previous) => ({
			...previous,
			[profile.id]: [...(previous[profile.id] ?? []), appointment],
		}));
	}

	function removeAppointment(id: Appointment["id"]) {
		setAppointments((previous) => ({
			...previous,
			[profile.id]: (previous[profile.id] ?? []).filter(
				(event) => event.id !== id,
			),
		}));
	}

	function updateMember(
		id: string,
		changes: Partial<Pick<DemoProfile, "active" | "quota" | "used">>,
	) {
		setMembers((previous) =>
			previous.map((member) =>
				member.id === id ? { ...member, ...changes } : member,
			),
		);
	}

	function savePreferences(value: Preferences) {
		setPreferencesByProfile((previous) => ({
			...previous,
			[profile.id]: value,
		}));
	}

	function addInvite(email: string) {
		setInvites((previous) =>
			previous.includes(email) ? previous : [...previous, email],
		);
	}

	return {
		profile,
		setProfile,
		members,
		events,
		preferences,
		addAppointment,
		removeAppointment,
		updateMember,
		savePreferences,
		invites,
		addInvite,
		paused,
		setPaused,
		budget,
		setBudget,
	};
}

const DemoContext = createContext<ReturnType<typeof useDemoState> | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
	const state = useDemoState();
	return <DemoContext.Provider value={state}>{children}</DemoContext.Provider>;
}

export function useDemo() {
	const state = useContext(DemoContext);
	if (!state) throw new Error("Contesto dell’anteprima assente.");
	return state;
}
