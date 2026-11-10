import Link from "next/link";
import { Icon } from "./icon";

export function Brand() {
	return (
		<Link className="brand" href="/" aria-label="Agenda AI, pagina iniziale">
			<span className="brand-mark">
				<Icon name="brand" size={21} />
			</span>
			<span>
				Agenda<span className="brand-ai"> AI</span>
			</span>
		</Link>
	);
}
