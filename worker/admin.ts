// Admin API. Everything here is under /admin/, which Cloudflare Access protects.
import { adminEmail } from "./auth";
import { json, type Env } from "./env";
import { lightroomPush, lightroomResync } from "./lightroom";
import { loadConfigJson, saveConfig } from "./store";

const IMS = "https://ims-na1.adobelogin.com/ims";
const STATE_COOKIE = "lr_oauth_state";

async function listImages(env: Env): Promise<Response> {
  const images: Array<{ id: string; filename: string; uploaded?: string }> = [];
  let cursor: string | undefined;
  do {
    const page = await env.IMAGES.hosted.list({ limit: 100, cursor });
    for (const img of page.images) images.push({ id: img.id, filename: img.filename || img.id, uploaded: img.uploaded });
    cursor = page.cursor;
  } while (cursor);
  return json({ images, hash: env.CF_IMAGES_HASH });
}

async function enrich(env: Env, body: any): Promise<Response> {
  if (!env.ANTHROPIC_API_KEY) return json({ error: "AI writing help isn't set up yet (ANTHROPIC_API_KEY missing)" }, 500);
  const { field = "", current = "", context = {}, mode: rawMode = "enrich" } = body;
  let mode = rawMode;
  const systemPrompt = "You are a writing assistant for a fine-art photography portfolio website called The Infinite Arch. " +
    "The photographer specializes in landscape and expedition photography with a Fujifilm GFX system. " +
    "The tone is: literary, contemplative, precise, like a quiet essay. Avoid clichés, marketing speak, em dashes, and exclamation marks. " +
    "Keep the voice grounded and authentic. Do not use em-dashes excessively.";
  const isPhoto = context.entity === "photo";
  const fieldHints: Record<string, string> = {
    description: "Write 2-3 sentences that capture the essence and intent of this body of work.",
    subtitle: "Write a short, evocative subtitle (under 10 words).",
    caption: "Write one short caption line for this single photograph (under 15 words).",
    altText: "Write concise, factual alt text describing what is visible in this photograph, for accessibility and image SEO (under 125 characters). Plain description, no artistic flourish, no 'image of' prefix.",
    storyTitle: "Write a short, literary title for this photograph's story page (under 8 words). No quotes.",
    storyBody: "Write 2-4 short paragraphs telling the story behind this photograph: the place, the moment, the intent. Separate paragraphs with a blank line. Plain text only, no headings or markdown.",
  };
  if (isPhoto) {
    fieldHints.title = "Write a short, evocative display title for this single photograph (under 8 words). No quotes.";
  }
  const hint = fieldHints[field as string] || "Write appropriate content for this field.";
  const ctxParts = ["title", "subtitle", "type", "location", "camera", "year", "caption", "image", "appearsIn", "storyTitle", "storyExcerpt"]
    .filter((k) => context[k])
    .map((k) => `${k}: ${context[k]}`);
  const ctxStr = ctxParts.join(", ");
  let userPrompt = "";
  if (mode === "enrich") {
    userPrompt = `Enrich and improve the following ${field} text for a photography portfolio. Make it more evocative and compelling while keeping the photographer's authentic voice. ${hint} Context: ${ctxStr}. Return ONLY the improved text, nothing else. Keep it roughly the same length unless the original is very short. Current text: ${current}`;
  } else if (mode === "generate") {
    userPrompt = `Generate a ${field} for a photography portfolio. Context: ${ctxStr}. Return ONLY the text, nothing else. ${hint}`;
  } else if (mode === "shorten") {
    userPrompt = `Make this ${field} text more concise while preserving its meaning and tone: ${current}\nReturn ONLY the shortened text.`;
  } else if (mode === "expand") {
    userPrompt = `Expand this ${field} text with more detail and depth while maintaining its tone. ${hint}\nContext: ${ctxStr}\nCurrent text: ${current}\nReturn ONLY the expanded text.`;
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: "claude-sonnet-5-6",
      max_tokens: 8192,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) return json({ error: data?.error?.message || `AI request failed (HTTP ${res.status})` }, 502);
  const text = (data.content || []).find((b: any) => b.type === "text")?.text || "";
  return json({ text: text.trim() });
}

async function adobeToken(env: Env, params: Record<string, string>): Promise<Response> {
  if (!env.ADOBE_CLIENT_ID || !env.ADOBE_CLIENT_SECRET) return json({ error: "Adobe client credentials are not configured" }, 500);
  const res = await fetch(`${IMS}/token/v3`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.ADOBE_CLIENT_ID, client_secret: env.ADOBE_CLIENT_SECRET, ...params }),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) return json({ error: "Adobe rejected the request", details: data }, 502);
  return json(data, 200, { "Set-Cookie": `${STATE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
}

export async function adminApi(request: Request, url: URL, env: Env): Promise<Response> {
  const email = await adminEmail(request, env);
  if (!email) return json({ error: "Unauthorized" }, 401);
  const isGet = request.method === "GET";
  // Other sites can't post here using the admin's sign-in.
  if (!isGet && request.headers.get("Origin") !== url.origin) return json({ error: "Forbidden" }, 403);

  const redirectUri = `${url.origin}/test/lightroom`;
  try {
    const body: any = isGet ? null : await request.json().catch(() => null);
    switch (`${request.method} ${url.pathname.slice("/admin/api".length)}`) {
      case "GET /auth/user":
        return json({ email, isAdmin: true });
      case "GET /config":
        return new Response(await loadConfigJson(env), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
      case "POST /config":
        await saveConfig(env, body);
        return json({ success: true, timestamp: new Date().toISOString() });
      case "GET /images/config":
        return json({ hash: env.CF_IMAGES_HASH });
      case "GET /images/list":
        return await listImages(env);
      case "POST /ai/enrich":
        return await enrich(env, body || {});
      case "GET /adobe/client-id": {
        if (!env.ADOBE_CLIENT_ID) return json({ error: "Lightroom isn't set up yet (ADOBE_CLIENT_ID missing)" }, 500);
        const state = crypto.randomUUID();
        return json({ clientId: env.ADOBE_CLIENT_ID, redirectUri, state }, 200, {
          "Set-Cookie": `${STATE_COOKIE}=${state}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`,
        });
      }
      case "POST /adobe/token": {
        const cookie = new RegExp(`(?:^|;\\s*)${STATE_COOKIE}=([^;]+)`).exec(request.headers.get("Cookie") || "")?.[1];
        if (!body?.code) return json({ error: "Authorization code required" }, 400);
        if (!cookie || body.state !== cookie) return json({ error: "Invalid or expired OAuth state. Please restart the connection." }, 400);
        return await adobeToken(env, { grant_type: "authorization_code", code: body.code, redirect_uri: redirectUri });
      }
      case "POST /adobe/refresh-token":
        if (!body?.refreshToken) return json({ error: "Refresh token required" }, 400);
        return await adobeToken(env, { grant_type: "refresh_token", refresh_token: body.refreshToken });
      case "GET /adobe/test-token": {
        const res = await fetch(`${IMS}/userinfo/v2`, { headers: { Authorization: request.headers.get("Authorization") || "" } });
        const user = await res.json().catch(() => ({}));
        return res.ok ? json({ valid: true, user }) : json({ valid: false, error: "Invalid or expired token" }, 401);
      }
      case "POST /lightroom/push":
        return await lightroomPush(request, env, body);
      case "POST /lightroom/resync":
        return await lightroomResync(request, env, body);
    }
    return json({ error: "Not found" }, 404);
  } catch (err: any) {
    console.error(`[Admin] ${request.method} ${url.pathname}:`, err);
    return json({ error: err?.message || "Request failed" }, 500);
  }
}
