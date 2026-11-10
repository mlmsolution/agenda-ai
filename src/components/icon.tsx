import type { ReactNode } from "react";

const icons = {
	brand: (
		<>
			<path d="M2 12h3l2-5 3 10 3-13 3 16 3-8h3" />
			<circle cx="20" cy="5" r="1" fill="currentColor" stroke="none" />
		</>
	),
	calendar: (
		<>
			<rect x="3" y="5" width="18" height="16" rx="3" />
			<path d="M3 10h18M8 3v4m8-4v4m-9 8h2m5 0h2" />
		</>
	),
	mic: (
		<>
			<rect x="9" y="3" width="6" height="12" rx="3" />
			<path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-3 0h6" />
		</>
	),
	spark: (
		<>
			<path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z" />
			<path d="M19 2v5m-2.5-2.5h5" />
		</>
	),
	arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
	next: <path d="m9 6 6 6-6 6" />,
	prev: <path d="m15 6-6 6 6 6" />,
	diagonal: <path d="M7 17 17 7M8 7h9v9" />,
	check: <path d="m5 12 4 4L19 6" />,
	clock: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 7v5l3 2" />
		</>
	),
	home: (
		<>
			<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
			<path d="M9 21v-7h6v7" />
		</>
	),
	settings: (
		<>
			<path d="M4 7h16M4 17h16" />
			<circle cx="9" cy="7" r="2.5" fill="var(--icon-fill, var(--surface))" />
			<circle cx="15" cy="17" r="2.5" fill="var(--icon-fill, var(--surface))" />
		</>
	),
	users: (
		<>
			<circle cx="9" cy="8" r="3" />
			<path d="M3 21v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m1-16a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2" />
		</>
	),
	moon: <path d="M20.9 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z" />,
	sun: (
		<>
			<circle cx="12" cy="12" r="4" />
			<path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
		</>
	),
	shield: (
		<>
			<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
			<path d="m9 12 2 2 4-4" />
		</>
	),
	plus: <path d="M12 5v14M5 12h14" />,
	alert: (
		<>
			<path d="M12 7v5m0 4h.01" />
			<circle cx="12" cy="12" r="9" />
		</>
	),
	volume: (
		<>
			<path d="M3 9v6h4l5 4V5L7 9zM16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12" />
		</>
	),
	chart: <path d="M4 3v17h17M8 15l4-5 4 2 5-7" />,
	install: <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />,
	stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
	menu: <path d="M4 6h16M4 12h16M4 18h16" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.7"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			{icons[name]}
		</svg>
	);
}
