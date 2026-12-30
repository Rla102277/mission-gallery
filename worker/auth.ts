// Cloudflare Access signs people in before a request gets here. This checks its signed
// token again, so the admin stays closed if Access is ever missing or misconfigured.
import type { Env } from "./env";

const decode = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const parse = (s: string) => JSON.parse(new TextDecoder().decode(decode(s)));

let certs: { at: number; team: string; keys: any[] } | null = null;

async function findKey(team: string, kid: string): Promise<any> {
  const fresh = certs && certs.team === team && Date.now() - certs.at < 3600_000;
  let key = fresh ? certs!.keys.find((k) => k.kid === kid) : null;
  if (!key) {
    const res = await fetch(`${team}/cdn-cgi/access/certs`);
    if (!res.ok) throw new Error(`Access certs HTTP ${res.status}`);
    certs = { at: Date.now(), team, keys: ((await res.json()) as any).keys || [] };
    key = certs.keys.find((k) => k.kid === kid);
  }
  return key;
}

/** The signed-in admin's email, or null. */
export async function adminEmail(request: Request, env: Env): Promise<string | null> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!env.TEAM_DOMAIN || !env.POLICY_AUD || !token) return null;
  try {
    const [head, body, sig] = token.split(".");
    const header = parse(head);
    if (header.alg !== "RS256") return null;
    const jwk = await findKey(env.TEAM_DOMAIN, header.kid);
    if (!jwk) return null;
    const alg = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e }, alg, false, ["verify"]);
    if (!(await crypto.subtle.verify(alg, key, decode(sig), new TextEncoder().encode(`${head}.${body}`)))) return null;
    const claims = parse(body);
    const now = Date.now() / 1000;
    if (claims.iss !== env.TEAM_DOMAIN || ![claims.aud].flat().includes(env.POLICY_AUD)) return null;
    if (typeof claims.exp !== "number" || claims.exp < now || (claims.nbf && claims.nbf > now + 60)) return null;
    const email = String(claims.email || "").toLowerCase();
    const allowed = env.ADMIN_EMAILS.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
    return allowed.includes(email) ? email : null;
  } catch (err) {
    console.error("[Auth] Token check failed:", err);
    return null;
  }
}
