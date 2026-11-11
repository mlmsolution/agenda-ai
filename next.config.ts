import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	devIndicators: false,
	logging: {
		incomingRequests: { ignore: [/^\/auth(?:\/|$)/] },
	},
	async headers() {
		return [
			...["/agenda/:path*", "/auth/:path*", "/accedi"].map((source) => ({
				source,
				headers: [{ key: "Cache-Control", value: "private, no-store" }],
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
