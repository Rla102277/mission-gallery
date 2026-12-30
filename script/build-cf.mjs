// Copies the public site into dist-cf for the Cloudflare Worker.
import { cpSync, rmSync, writeFileSync } from "node:fs";

const out = "dist-cf";
const skip = new Set(["hope-hike.html", "sign-in.html", "sign-up.html"]);

rmSync(out, { recursive: true, force: true });
cpSync("index.html", `${out}/index.html`);
cpSync("admin/index.html", `${out}/admin/index.html`);
cpSync("assets", `${out}/assets`, {
  recursive: true,
  filter: (src) => !src.endsWith("clerk-auth.js"), // Replit sign-in only
});
cpSync("pages", `${out}/pages`, {
  recursive: true,
  filter: (src) => !skip.has(src.split(/[\\/]/).pop()),
});
// Keep the temporary workers.dev address out of search results.
writeFileSync(`${out}/_headers`, "https://:project.:subdomain.workers.dev/*\n  X-Robots-Tag: noindex\n");
