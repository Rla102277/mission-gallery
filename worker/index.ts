import { adminApi } from "./admin";
import type { Env } from "./env";
import {
  dynamicPageShell, findStoryBySlug, listStoryEntries, setSite, storyNotFoundShell, storyPageShell,
} from "./render";
import { loadPublicConfigJson } from "./store";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BUILT_IN = ["home", "portfolio", "about", "prints", "hope-hike", "contact"];

function reply(body: string, type: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": `${type}; charset=utf-8` } });
}

function sitemap(base: string, config: Record<string, any>): string {
  const urls = ["/", ...["portfolio", "galleries", "about", "prints", "contact"].map((p) => `/pages/${p}.html`)];
  for (const slug of Object.keys(config.pages || {})) {
    if (!BUILT_IN.includes(slug) && SLUG.test(slug)) urls.push(`/pages/${slug}.html`);
  }
  for (const e of listStoryEntries()) urls.push(`/work/${e.meta.slug}`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join("\n") + `\n</urlset>`;
}

async function route(request: Request, url: URL, env: Env): Promise<Response> {
  const path = url.pathname;
  if (path.startsWith("/admin/api/")) return adminApi(request, url, env);
  if (request.method !== "GET" && request.method !== "HEAD") return reply("Method not allowed", "text/plain", 405);

  if (path === "/") return env.ASSETS.fetch(new URL("/index.html", url));
  // Everything under /admin/ sits behind Cloudflare Access.
  if (path === "/admin") return Response.redirect(`${url.origin}/admin/`, 302);
  if (path === "/admin/") return env.ASSETS.fetch(new URL("/admin/index.html", url));
  // Adobe sends people back to this address after they connect Lightroom.
  if (path === "/test/lightroom") return env.ASSETS.fetch(new URL("/pages/lightroom-connect.html", url));
  if (path === "/api/images/config") {
    return reply(JSON.stringify({ hash: env.CF_IMAGES_HASH, smugmug: true }), "application/json");
  }
  if (/^\/pages\/hope-hike(\.html)?$/.test(path)) return Response.redirect("https://findthenextpath.com", 301);

  const page = /^\/pages\/([^/]+)\.html$/.exec(path)?.[1];
  const work = /^\/work\/([^/]+)$/.exec(path)?.[1];
  if (path !== "/api/config" && path !== "/sitemap.xml" && !page && !work) return reply("Not found", "text/plain", 404);

  const configJson = await loadPublicConfigJson(env);
  if (path === "/api/config") return reply(configJson, "application/json");
  const config = JSON.parse(configJson);
  setSite(config, env.CF_IMAGES_HASH); // used right away below, with no await in between
  if (path === "/sitemap.xml") return reply(sitemap(url.origin, config), "application/xml");
  if (page) {
    return SLUG.test(page) && Object.hasOwn(config.pages || {}, page)
      ? reply(dynamicPageShell(page), "text/html")
      : reply("Not found", "text/plain", 404);
  }
  const entry = SLUG.test(work!) ? findStoryBySlug(work!) : null;
  return entry
    ? reply(storyPageShell(entry.id, entry.meta), "text/html")
    : reply(storyNotFoundShell(), "text/html", 404);
}

// Static files are served before this runs; it only sees everything else.
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const res = await route(request, url, env);
    if (!url.hostname.endsWith(".workers.dev")) return res;
    const copy = new Response(res.body, res);
    copy.headers.set("X-Robots-Tag", "noindex");
    return copy;
  },
};
