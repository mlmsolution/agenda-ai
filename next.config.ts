import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	devIndicators: false,
	logging: {
		incomingRequests: {
			ignore: [
				/^\/auth(?:\/|$)/,
				/^\/api\/(?:google\/calendar|agenda\/(?:calendario|assistente))/,
			],
		},
	},
	async headers() {
		return [
			...[
				"/agenda/:path*",
				"/agenda-diretta",
				"/auth/:path*",
				"/accedi",
				"/api/google/calendar/:path*",
				"/api/agenda/calendario",
				"/api/agenda/assistente",
			].map((source) => ({
				source,
				headers: [
					{ key: "Cache-Control", value: "private, no-store" },
					{ key: "Referrer-Policy", value: "same-origin" },
				],
			})),
			{
				source: "/sw.js",
				headers: [
					{
						key: "Cache-Control",
						value: "no-cache, no-store, must-revalidate",
					},
					{ key: "X-Content-Type-Options", value: "nosniff" },
				],
			},
		];
	},
	turbopack: {
		rules: {
			"*.css": {
				loaders: ["@tailwindcss/turbopack"],
				as: "*.css",
			},
		},
	},
};

export default nextConfig;
