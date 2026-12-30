import seed from "../data/tia-config.json";
import type { Env } from "./env";

// Each save adds a row, so an earlier version can be restored. The newest KEEP rows stay.
const KEEP = 50;
const seedJson = JSON.stringify(seed);

export async function loadConfigJson(env: Env): Promise<string> {
  try {
    const row = await env.DB.prepare("SELECT config FROM site_config ORDER BY id DESC LIMIT 1").first();
    return row?.config ?? seedJson;
  } catch (err) {
    // Before the first save there is no table yet.
    if (String(err).includes("no such table")) return seedJson;
    throw err;
  }
}

// The public site stays up on the bundled copy if the database is unreachable.
export async function loadPublicConfigJson(env: Env): Promise<string> {
  try {
    return await loadConfigJson(env);
  } catch (err) {
    console.error("[Config] Database read failed, serving the bundled copy:", err);
    return seedJson;
  }
}

export async function saveConfig(env: Env, config: Record<string, any>): Promise<void> {
  if (!config || typeof config !== "object" || !config.pages || !Array.isArray(config.portfolioWorks)) {
    throw new Error("Refusing to save: the site content looks incomplete. Reload the admin and try again.");
  }
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS site_config (id INTEGER PRIMARY KEY AUTOINCREMENT, config TEXT NOT NULL, saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"),
    env.DB.prepare("INSERT INTO site_config (config) VALUES (?)").bind(JSON.stringify(config)),
    env.DB.prepare("DELETE FROM site_config WHERE id <= (SELECT MAX(id) FROM site_config) - ?").bind(KEEP),
  ]);
}
