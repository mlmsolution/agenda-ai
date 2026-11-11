import { InviteForm, MemberForm, type Member } from "@/account/forms";
import { requireAdmin } from "@/auth/server";

export default async function PrivateAdministration() {
	const { client } = await requireAdmin();
	const result = await client.rpc("agenda_admin_members");
	if (result.error)
		throw new Error("Impossibile caricare gli utenti autorizzati.");
	const members = result.data as Member[];

	return (
		<>
			<div className="screen-heading">
				<div>
					<p className="eyebrow">BETA PRIVATA</p>
					<h1>Amministrazione</h1>
					<p className="screen-intro">
						Autorizza gli account Google e gestisci stato e quota degli utenti.
					</p>
				</div>
			</div>
			<section className="panel">
				<InviteForm />
			</section>
			<section className="panel members-panel">
				{members.map((member) => (
					<MemberForm key={member.email} member={member} />
				))}
			</section>
		</>
	);
}
