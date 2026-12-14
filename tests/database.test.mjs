import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

const admin = "00000000-0000-4000-8000-000000000001";
const member = "00000000-0000-4000-8000-000000000002";
const stranger = "00000000-0000-4000-8000-000000000003";

test("migrazione PostgreSQL e autorizzazioni della beta", async (suite) => {
	const db = await PGlite.create();
	suite.after(() => db.close());
	await db.exec(`
    create role anon;
    create role authenticated;
    create role supabase_auth_admin;
    create role service_role;
    create schema auth;
    create table auth.users (
      id uuid primary key,
      email text,
      email_confirmed_at timestamptz,
      raw_user_meta_data jsonb default '{}',
      raw_app_meta_data jsonb default '{}'
    );
    create table auth.identities (
      user_id uuid references auth.users(id),
      provider text,
      identity_data jsonb
    );
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;
  `);
	await db.exec(
		await readFile(
			new URL(
				"../supabase/migrations/20261110000100_agenda_accounts.sql",
				import.meta.url,
			),
			"utf8",
		),
	);

	// Gli indirizzi e le identità seguenti sono esclusivamente fixture inventate.
	await db.exec(
		await readFile(
			new URL(
				"../supabase/migrations/20261111000100_calendar_connections.sql",
				import.meta.url,
			),
			"utf8",
		),
	);
	await db.exec(`
    insert into agenda_private.invites (email, role)
      values ('admin@example.com', 'ADMIN'), ('tester@example.com', 'USER');
  `);
	for (const [id, email] of [
		[admin, "admin@example.com"],
		[member, "tester@example.com"],
		[stranger, "estraneo@example.com"],
	]) {
		await db.query(
			`insert into auth.users values ($1, $2, now(), '{"full_name":"Persona di test","role":"ADMIN"}', '{"provider":"google"}')`,
			[id, email],
		);
		await db.query(
			`insert into auth.identities values ($1::uuid, 'google', jsonb_build_object('email', $2::text, 'email_verified', true, 'sub', $1::text))`,
			[id, email],
		);
	}

	async function asUser(id, run, role = "authenticated") {
		assert.ok(["authenticated", "anon", "supabase_auth_admin"].includes(role));
		await db.exec(`set role ${role}`);
		await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
			id ?? "",
		]);
		try {
			return await run();
		} finally {
			await db.exec("reset role");
		}
	}

	async function claim(id) {
		return asUser(
			id,
			async () =>
				(await db.query("select public.agenda_claim_invite() as allowed"))
					.rows[0].allowed,
		);
	}

	await suite.test(
		"ammette solo il provider Google e gli indirizzi invitati",
		async () => {
			async function allowed(email, provider) {
				return asUser(
					null,
					async () => {
						const payload = { user: { email, app_metadata: { provider } } };
						const result = await db.query(
							"select public.agenda_before_user_created($1::jsonb) as result",
							[JSON.stringify(payload)],
						);
						return !result.rows[0].result.error;
					},
					"supabase_auth_admin",
				);
			}
			assert.equal(await allowed("admin@example.com", "google"), true);
			assert.equal(await allowed("tester@example.com", "google"), true);
			assert.equal(await allowed("estraneo@example.com", "google"), false);
			assert.equal(await allowed("admin@example.com", "email"), false);
			assert.equal(await claim(stranger), false);
		},
	);

	await suite.test(
		"riscatta gli inviti una volta e assegna i ruoli dal database",
		async () => {
			assert.equal(await claim(admin), true);
			assert.equal(await claim(member), true);
			assert.equal(await claim(admin), true);
			const roles = (
				await db.query("select id, role from public.profiles order by id")
			).rows;
			assert.deepEqual(roles, [
				{ id: admin, role: "ADMIN" },
				{ id: member, role: "USER" },
			]);
			assert.equal(
				(
					await db.query(
						"select count(*)::int as count from public.preferences",
					)
				).rows[0].count,
				2,
			);
		},
	);

	await suite.test("RLS separa i dati anche per l’amministratore", async () => {
		for (const id of [admin, member]) {
			await asUser(id, async () => {
				assert.deepEqual(
					(await db.query("select id from public.profiles")).rows,
					[{ id }],
				);
				assert.deepEqual(
					(await db.query("select user_id from public.preferences")).rows,
					[{ user_id: id }],
				);
				assert.deepEqual(
					(await db.query("select user_id from public.quotas")).rows,
					[{ user_id: id }],
				);
				const other = id === admin ? member : admin;
				const change = await db.query(
					"update public.preferences set buffer_minutes = 15 where user_id = $1 returning user_id",
					[other],
				);
				assert.equal(change.rows.length, 0);
			});
		}
		await asUser(member, async () => {
			await assert.rejects(
				() => db.exec("update public.profiles set role = 'ADMIN'"),
				/permission denied/i,
			);
			await assert.rejects(
				() => db.exec("update public.quotas set monthly_commands = 1000"),
				/permission denied/i,
			);
			await assert.rejects(
				() => db.exec("select * from agenda_private.invites"),
				/permission denied/i,
			);
			await assert.rejects(
				() => db.exec("select public.agenda_admin_members()"),
				/amministrativo/i,
			);
			await assert.rejects(
				() =>
					db.exec(
						"select public.agenda_admin_invite_user('terzo@example.com')",
					),
				/amministrativo/i,
			);
		});
	});

	await suite.test(
		"preferenze persistenti e vincoli applicati anche senza frontend",
		async () => {
			await asUser(member, () =>
				db.exec(
					"update public.preferences set work_start='08:30', buffer_minutes=15",
				),
			);
			await asUser(admin, async () => {
				assert.equal(
					(await db.query("select buffer_minutes from public.preferences"))
						.rows[0].buffer_minutes,
					0,
				);
			});
			await asUser(member, async () => {
				const row = (
					await db.query(
						"select work_start, buffer_minutes from public.preferences",
					)
				).rows[0];
				assert.equal(row.work_start, "08:30:00");
				assert.equal(row.buffer_minutes, 15);
				await assert.rejects(
					() =>
						db.exec(
							"update public.preferences set work_start='19:00',work_end='18:00'",
						),
					/check constraint/i,
				);
				await assert.rejects(
					() =>
						db.exec("update public.preferences set appointment_minutes=999"),
					/check constraint/i,
				);
			});
		},
	);

	await suite.test(
		"revoca immediata dell’accesso applicativo e limite dei due invitati",
		async () => {
			await asUser(admin, async () => {
				assert.equal(
					(
						await db.query(
							"select count(*)::int as count from public.agenda_admin_members()",
						)
					).rows[0].count,
					2,
				);
				await assert.rejects(
					() =>
						db.exec(
							"select public.agenda_admin_invite_user('terzo@example.com')",
						),
					/Limite utenti/i,
				);
				await db.query(
					"select public.agenda_admin_update_user($1, false, 25)",
					[member],
				);
				assert.equal(
					(
						await db.query(
							"select public.agenda_admin_update_user($1, false, 25) as result",
							[admin],
						)
					).rows[0].result,
					false,
				);
			});
			assert.equal(await claim(member), false);
			await asUser(member, async () => {
				assert.equal(
					(await db.query("select * from public.profiles")).rows.length,
					0,
				);
				assert.equal(
					(await db.query("select * from public.preferences")).rows.length,
					0,
				);
				assert.equal(
					(await db.query("select * from public.quotas")).rows.length,
					0,
				);
			});
			await asUser(admin, () =>
				db.query("select public.agenda_admin_update_user($1, true, 25)", [
					member,
				]),
			);
			assert.equal(await claim(member), true);
		},
	);

	await suite.test(
		"identità Google non verificata e sessione anonima restano escluse",
		async () => {
			await db.query(
				"update auth.identities set identity_data = jsonb_set(identity_data, '{email_verified}', 'false') where user_id = $1",
				[member],
			);
			assert.equal(await claim(member), false);
			await asUser(
				null,
				async () => {
					await assert.rejects(
						() => db.exec("select * from public.profiles"),
						/permission denied/i,
					);
					await assert.rejects(
						() => db.exec("select public.agenda_claim_invite()"),
						/permission denied/i,
					);
				},
				"anon",
			);
		},
	);

	await suite.test(
		"separa le connessioni cifrate e le richieste Calendar dei due utenti",
		async () => {
			const request = "00000000-0000-4000-8000-000000000100";
			for (const user of [admin, member]) {
				await asUser(user, async () => {
					await db.query(
						"insert into public.calendar_connections(user_id, credentials) values ($1, repeat('x', 64))",
						[user],
					);
					await db.query(
						"insert into public.calendar_requests values ($1, $2, repeat('a', 64))",
						[user, request],
					);
					const connection = await db.query(
						"select user_id from public.calendar_connections",
					);
					assert.deepEqual(connection.rows, [{ user_id: user }]);
					assert.deepEqual(
						(await db.query("select user_id from public.calendar_requests"))
							.rows,
						[{ user_id: user }],
					);
				});
			}
			await asUser(admin, async () => {
				assert.deepEqual(
					(
						await db.query(
							"delete from public.calendar_connections where user_id=$1 returning user_id",
							[member],
						)
					).rows,
					[],
				);
				await assert.rejects(
					() =>
						db.query(
							"insert into public.calendar_requests values ($1, $2, repeat('a', 64))",
							[member, "00000000-0000-4000-8000-000000000101"],
						),
					/row-level security/i,
				);
			});
			await asUser(
				null,
				async () => {
					await assert.rejects(
						() => db.exec("select * from public.calendar_connections"),
						/permission denied/i,
					);
				},
				"anon",
			);
		},
	);
	await suite.test(
		"conta una volta audio e testo e blocca richieste duplicate, quota e budget",
		async () => {
			await db.exec(
				await readFile(
					new URL(
						"../supabase/migrations/20261111000200_assistant_usage.sql",
						import.meta.url,
					),
					"utf8",
				),
			);
			const command = "00000000-0000-4000-8000-000000000120";
			const next = "00000000-0000-4000-8000-000000000121";
			await db.query(
				"update public.quotas set monthly_commands=1 where user_id=$1",
				[member],
			);
			const reserve = async (owner, id, kind, cost) =>
				(
					await db.query(
						"select public.agenda_assistant_reserve($1,$2,$3,$4,5000) as result",
						[owner, id, kind, cost],
					)
				).rows[0].result;
			await db.exec("set role service_role");
			try {
				assert.equal(await reserve(member, command, "audio", 4500), "ok");
				assert.equal(
					await reserve(member, command, "audio", 4500),
					"duplicate",
				);
				assert.equal(await reserve(member, command, "intent", 900), "budget");
				await db.query(
					"select public.agenda_assistant_settle($1,$2,'audio',100)",
					[member, command],
				);
				assert.equal(await reserve(member, command, "intent", 900), "ok");
				assert.equal(await reserve(member, next, "intent", 900), "quota");
				assert.equal(await reserve(admin, next, "audio", 4500), "budget");
				assert.equal(await reserve(member, next, "confirm", 0), "ok");
				assert.equal(await reserve(member, next, "confirm", 0), "duplicate");
			} finally {
				await db.exec("reset role");
			}
			await asUser(member, async () => {
				const result = (
					await db.query(
						"select commands::int, estimated_micro_usd::int, monthly_limit from public.agenda_assistant_usage()",
					)
				).rows[0];
				assert.deepEqual(result, {
					commands: 1,
					estimated_micro_usd: 1000,
					monthly_limit: 1,
				});
				await assert.rejects(
					() => reserve(member, next, "intent", 1),
					/permission denied/i,
				);
			});
			await asUser(admin, async () => {
				assert.equal(
					(
						await db.query(
							"select commands::int from public.agenda_assistant_usage()",
						)
					).rows[0].commands,
					0,
				);
			});
		},
	);
});
