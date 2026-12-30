import siteConfig from "../data/tia-config.json";
import {
  dynamicPageShell, findStoryBySlug, listStoryEntries, setSite, storyNotFoundShell, storyPageShell,
} from "./render";

interface Env {
  ASSETS: { fetch(req: Request | URL | string): Promise<Response> };
  CF_IMAGES_HASH: string;
}

const config = siteConfig as Record<string, any>;
const configJson = JSON.stringify(config);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BUILT_IN = ["home", "portfolio", "about", "prints", "hope-hike", "contact"];

function reply(body: string, type: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": `${type}; charset=utf-8` } });
}

function sitemap(base: string): string {
  const urls = ["/", ...["portfolio", "galleries", "about", "prints", "contact"].map((p) => `/pages/${p}.html`)];
  for (const slug of Object.keys(config.pages || {})) {
    if (!BUILT_IN.includes(slug) && SLUG.test(slug)) urls.push(`/pages/${slug}.html`);
  }
  for (const e of listStoryEntries()) urls.push(`/work/${e.meta.slug}`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join("\n") + `\n</urlset>`;
}

function route(url: URL, env: Env): Response | Promise<Response> {
  const path = url.pathname;
  if (path === "/") return env.ASSETS.fetch(new URL("/index.html", url));
  if (path === "/api/config") return reply(configJson, "application/json");
  if (path === "/api/images/config") {
    return reply(JSON.stringify({ hash: env.CF_IMAGES_HASH, smugmug: true }), "application/json");
  }
  if (path === "/sitemap.xml") return reply(sitemap(url.origin), "application/xml");
  if (/^\/pages\/hope-hike(\.html)?$/.test(path)) return Response.redirect("https://findthenextpath.com", 301);
  if (/^\/admin(\/|$)/.test(path)) return reply("The admin is being moved to Cloudflare.", "text/plain", 503);

  const page = /^\/pages\/([^/]+)\.html$/.exec(path)?.[1];
  if (page && SLUG.test(page) && Object.hasOwn(config.pages || {}, page)) {
    return reply(dynamicPageShell(page), "text/html");
  }
  const work = /^\/work\/([^/]+)$/.exec(path)?.[1];
  if (work) {
    const entry = SLUG.test(work) ? findStoryBySlug(work) : null;
    return entry
      ? reply(storyPageShell(entry.id, entry.meta), "text/html")
      : reply(storyNotFoundShell(), "text/html", 404);
  }
  return reply("Not found", "text/plain", 404);
}

// Static files are served before this runs; it only sees everything else.
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") return reply("Method not allowed", "text/plain", 405);
    setSite(config, env.CF_IMAGES_HASH);
    const url = new URL(request.url);
    const res = await route(url, env);
    if (!url.hostname.endsWith(".workers.dev")) return res;
    const copy = new Response(res.body, res);
    copy.headers.set("X-Robots-Tag", "noindex");
    return copy;
  },
};
