import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

test("la build serve la pagina iniziale e la pagina 404 in italiano", async (context) => {
  const server = spawn(process.execPath, [
    require.resolve("next/dist/bin/next"),
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "0",
  ]);
  context.after(() => server.kill());

  const url = await new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => {
      reject(new Error(`Il server non si è avviato.\n${output}`));
    }, 15_000);

    server.once("error", reject);
    server.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Next.js è terminato con codice ${code}.\n${output}`));
    });
    server.stderr.on("data", (chunk) => { output += chunk; });
    server.stdout.on("data", (chunk) => {
      output += chunk;
      const address = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (address && output.includes("Ready")) {
        clearTimeout(timer);
        resolve(address);
      }
    });
  });

  const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<html lang="it">/);
  assert.match(html, /<title>Agenda AI<\/title>/);
  assert.match(html, /<h1[^>]*>La tua agenda, organizzata con la voce\.<\/h1>/);

  const missing = await fetch(new URL("/pagina-inesistente", url), {
    signal: AbortSignal.timeout(5_000),
  });
  assert.equal(missing.status, 404);
  const missingHtml = await missing.text();
  assert.match(missingHtml, /<html lang="it">/);
  assert.match(missingHtml, /<title>Pagina non trovata \| Agenda AI<\/title>/);
  assert.match(missingHtml, /<h1[^>]*>Pagina non trovata<\/h1>/);
  assert.match(missingHtml, /<a[^>]*href="\/"[^>]*>Torna alla pagina iniziale<\/a>/);
});
