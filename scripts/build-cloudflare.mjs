import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, renameSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const root = process.cwd();
const held = [];
let code = 1;
try {
	// OpenNext embeds .env files in its server bundle. Secrets belong to Workers.
	const entries = readdirSync(root);
	if (entries.some((name) => name.startsWith(".cloudflare-hold-"))) {
		throw new Error("Ripristinare i file .env sospesi prima della build.");
	}
	const files = entries.filter(
		(name) => /^\.env(?:$|\.)/.test(name) && name !== ".env.example",
	);
	for (const name of files) {
		const source = path.join(root, name);
		const target = path.join(root, `.cloudflare-hold-${name}`);
		if (existsSync(target)) throw new Error("Backup di build già presente.");
		renameSync(source, target);
		held.push([source, target]);
	}
	const entry = path.join(
		path.dirname(require.resolve("@opennextjs/cloudflare/package.json")),
		"dist/cli/index.js",
	);
	const result = spawnSync(process.execPath, [entry, "build"], {
		stdio: "inherit",
		env: { ...process.env, CI: "true" },
	});
	if (result.error) throw result.error;
	code = result.status ?? 1;
} finally {
	for (const [source, target] of held.reverse()) renameSync(target, source);
}
process.exitCode = code;
