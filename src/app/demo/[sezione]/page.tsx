import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Administration } from "@/demo/administration";
import { Assistant } from "@/demo/assistant";
import { Calendar } from "@/demo/calendar";
import { Settings } from "@/demo/settings";

const sections = {
	calendario: { title: "Calendario", Screen: Calendar },
	assistente: { title: "Assistente", Screen: Assistant },
	impostazioni: { title: "Impostazioni", Screen: Settings },
	amministrazione: { title: "Amministrazione", Screen: Administration },
};

type Props = { params: Promise<{ sezione: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
	return Object.keys(sections).map((sezione) => ({ sezione }));
}

async function getSection(params: Props["params"]) {
	const { sezione } = await params;
	if (!Object.hasOwn(sections, sezione)) notFound();
	return sections[sezione as keyof typeof sections];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { title } = await getSection(params);
	return { title };
}

export default async function DemoSection({ params }: Props) {
	const { Screen } = await getSection(params);
	return <Screen />;
}
