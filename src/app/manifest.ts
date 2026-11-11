import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
	return {
		id: "/",
		name: "Agenda AI",
		short_name: "Agenda AI",
		description: "La tua agenda, organizzata con la voce.",
		lang: "it",
		start_url: "/agenda",
		scope: "/",
		display: "standalone",
		background_color: "#0a0b12",
		theme_color: "#0a0b12",
		icons: [
			{
				src: "/icone/agenda-192.png",
				sizes: "192x192",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/icone/agenda-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/icone/agenda-maskable.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "maskable",
			},
		],
	};
}
