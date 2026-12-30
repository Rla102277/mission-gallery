// Lightroom to Cloudflare Images, moved from server/lightroom.ts.
import { json, type Env } from "./env";
import { loadConfigJson, saveConfig } from "./store";

const LR_BASE = "https://lr.adobe.io";
const RENDITION_SIZE = "2048";
const POLL_MAX_MS = 90 * 1000; // per-asset cap; the admin pushes assets one at a time
const POLL_DELAYS_MS = [2000, 3000, 5000, 8000, 12000, 15000, 15000, 15000, 15000];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function lrHeaders(request: Request, env: Env): Record<string, string> | null {
  const token = request.headers.get("X-Lightroom-Token");
  if (!token || !env.ADOBE_CLIENT_ID) return null;
  return { Authorization: `Bearer ${token}`, "X-API-Key": env.ADOBE_CLIENT_ID };
}

function safeId(v: any): string | null {
  return typeof v === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(v) ? v : null;
}

// Fetch the 2048 rendition, generating it if needed. Returns JPEG bytes.
async function fetchRendition(catalogId: string, assetId: string, headers: Record<string, string>): Promise<ArrayBuffer> {
  const url = `${LR_BASE}/v2/catalogs/${catalogId}/assets/${assetId}/renditions/${RENDITION_SIZE}`;
  let generated = false;
  const started = Date.now();
  let attempt = 0;

  while (true) {
    const res = await fetch(url, { headers });
    if (res.status === 200) {
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 100) throw new Error("Rendition response was empty");
      return buf;
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error(`Lightroom auth failed (${res.status}) — reconnect Lightroom and try again`);
    }
    if (!generated && (res.status === 404 || res.status === 202)) {
      // Ask Lightroom to generate the rendition (async)
      const gen = await fetch(`${LR_BASE}/v2/catalogs/${catalogId}/assets/${assetId}/renditions`, {
        method: "POST",
        headers: { ...headers, "X-Generate-Renditions": RENDITION_SIZE },
      });
      if (gen.status === 401 || gen.status === 403) {
        throw new Error(`Lightroom auth failed (${gen.status}) during rendition generation`);
      }
      if (![200, 201, 202].includes(gen.status)) {
        throw new Error(`Rendition generation request failed (HTTP ${gen.status})`);
      }
      generated = true;
    } else if (![404, 202].includes(res.status)) {
      throw new Error(`Rendition fetch failed (HTTP ${res.status})`);
    }
    if (Date.now() - started > POLL_MAX_MS) {
      throw new Error("Timed out waiting for Lightroom to generate the rendition — try again in a minute");
    }
    await sleep(POLL_DELAYS_MS[Math.min(attempt, POLL_DELAYS_MS.length - 1)]);
    attempt++;
  }
}

// Deterministic id lr-{assetId}: an existing copy is replaced, which is what resync relies on.
async function uploadToCdn(env: Env, assetId: string, bytes: ArrayBuffer, filename: string): Promise<string> {
  const imageId = `lr-${assetId}`;
  const options = { id: imageId, filename: filename || `${imageId}.jpg` };
  if (await env.IMAGES.hosted.image(imageId).details().catch(() => null)) {
    await env.IMAGES.hosted.image(imageId).delete();
  }
  await env.IMAGES.hosted.upload(bytes, options);
  return imageId;
}

function cdnUrls(hash: string, imageId: string, version?: number) {
  const v = version ? `?v=${version}` : "";
  const u = (variant: string) => `https://imagedelivery.net/${hash}/${imageId}/${variant}${v}`;
  // Map site size slots to the account's existing variants
  return { medium: u("thumb"), large: u("cover"), xlarge: u("hero"), x2large: u("full") };
}

function makePhotoObject(hash: string, assetId: string, imageId: string, filename: string, caption: string) {
  return {
    imageKey: imageId,
    source: "lightroom",
    assetId,
    filename: filename || `${imageId}.jpg`,
    caption: caption || "",
    sizes: cdnUrls(hash, imageId),
  };
}

function isSameAsset(p: any, assetId: string): boolean {
  return !!(p && typeof p === "object" && (p.imageKey === assetId || p.assetId === assetId));
}

// Add the photo object to each destination in the config. Returns labels of destinations changed.
function addToDestinations(
  config: Record<string, any>,
  photo: any,
  destinations: Array<{ workId?: string; galleryId?: string; folderId?: string }>
): { added: string[]; skipped: string[]; errors: string[] } {
  const added: string[] = [];
  const skipped: string[] = [];
  const errors: string[] = [];
  const works: any[] = config.portfolioWorks || [];
  for (const dest of destinations) {
    const work = works.find((w) => w && w.id === dest.workId);
    if (!work) { errors.push(`Unknown collection set: ${dest.workId}`); continue; }
    const gallery = (work.galleries || []).find((g: any) => g && g.id === dest.galleryId);
    if (!gallery) { errors.push(`Unknown collection: ${dest.galleryId}`); continue; }
    let label = `${work.title || work.id} / ${gallery.title || gallery.id}`;
    let list: any[];
    if (dest.folderId) {
      const folder = (gallery.folders || []).find((f: any) => f && f.id === dest.folderId);
      if (!folder) { errors.push(`Unknown folder: ${dest.folderId}`); continue; }
      if (!Array.isArray(folder.photos)) folder.photos = [];
      list = folder.photos;
      label += ` / ${folder.title || folder.id}`;
    } else {
      if (!Array.isArray(gallery.photos)) gallery.photos = [];
      list = gallery.photos;
    }
    if (list.some((p) => isSameAsset(p, photo.assetId))) {
      skipped.push(label);
    } else {
      list.push(photo);
      added.push(label);
    }
  }
  return { added, skipped, errors };
}

// Update every config occurrence of the asset with fresh CDN URLs. Returns count.
// Handles both object photo refs and legacy string refs (assetId or lr-{assetId})
// on cover/featured fields by upgrading strings to full photo objects.
function updateAssetUrls(hash: string, config: Record<string, any>, assetId: string, imageId: string, version: number): number {
  let count = 0;
  const sizes = cdnUrls(hash, imageId, version);
  const freshen = (p: any) => {
    if (!isSameAsset(p, assetId)) return;
    p.sizes = { ...sizes };
    count++;
  };
  const isStringRef = (v: any) => typeof v === "string" && (v === assetId || v === imageId);
  const freshenField = (owner: any, key: string) => {
    if (!owner) return;
    const v = owner[key];
    if (isStringRef(v)) {
      const photo = makePhotoObject(hash, assetId, imageId, "", "");
      photo.sizes = { ...sizes };
      owner[key] = photo;
      count++;
    } else {
      freshen(v);
    }
  };
  for (const work of config.portfolioWorks || []) {
    if (!work) continue;
    freshenField(work, "coverAssetId");
    freshenField(work, "featuredImageId");
    for (const gallery of work.galleries || []) {
      if (!gallery) continue;
      freshenField(gallery, "coverAssetId");
      (gallery.photos || []).forEach(freshen);
      for (const folder of gallery.folders || []) {
        if (!folder) continue;
        freshenField(folder, "coverAssetId");
        (folder.photos || []).forEach(freshen);
      }
    }
  }
  return count;
}

export async function lightroomPush(request: Request, env: Env, body: any): Promise<Response> {
  const headers = lrHeaders(request, env);
  if (!headers) return json({ error: "Missing Lightroom token (X-Lightroom-Token header)" }, 400);
  const catalogId = safeId(body?.catalogId);
  const assetId = safeId(body?.assetId);
  if (!catalogId || !assetId) return json({ error: "catalogId and assetId are required" }, 400);
  const destinations = Array.isArray(body?.destinations) ? body.destinations : [];
  const setCover = body?.setCover; // optional {workId, galleryId?, folderId?}
  if (!destinations.length && !setCover) return json({ error: "At least one destination (or setCover) is required" }, 400);
  const filename = typeof body?.filename === "string" ? body.filename.slice(0, 200) : "";
  const caption = typeof body?.caption === "string" ? body.caption.slice(0, 500) : "";

  const bytes = await fetchRendition(catalogId, assetId, headers);
  const imageId = await uploadToCdn(env, assetId, bytes, filename);
  const photo = makePhotoObject(env.CF_IMAGES_HASH, assetId, imageId, filename, caption);

  const config = JSON.parse(await loadConfigJson(env));
  const result = addToDestinations(config, photo, destinations);

  let coverSet: string | null = null;
  if (setCover && typeof setCover === "object") {
    const works: any[] = config.portfolioWorks || [];
    const work = works.find((w) => w && w.id === setCover.workId);
    if (work) {
      if (setCover.folderId) {
        const gal = (work.galleries || []).find((g: any) => g?.id === setCover.galleryId);
        const folder = gal ? (gal.folders || []).find((f: any) => f?.id === setCover.folderId) : null;
        if (folder) { folder.coverAssetId = photo; coverSet = folder.title || folder.id; }
      } else if (setCover.galleryId) {
        const gal = (work.galleries || []).find((g: any) => g?.id === setCover.galleryId);
        if (gal) { gal.coverAssetId = photo; coverSet = gal.title || gal.id; }
      } else {
        work.coverAssetId = photo;
        coverSet = work.title || work.id;
      }
    }
  }

  if (result.added.length || coverSet) await saveConfig(env, config);
  return json({ success: true, assetId, imageId, cdnUrl: photo.sizes.x2large, ...result, coverSet });
}

export async function lightroomResync(request: Request, env: Env, body: any): Promise<Response> {
  const headers = lrHeaders(request, env);
  if (!headers) return json({ error: "Missing Lightroom token (X-Lightroom-Token header)" }, 400);
  const catalogId = safeId(body?.catalogId);
  const assetId = safeId(body?.assetId);
  if (!catalogId || !assetId) return json({ error: "catalogId and assetId are required" }, 400);

  // Force regeneration so a re-edited photo gets a fresh rendition
  await fetch(`${LR_BASE}/v2/catalogs/${catalogId}/assets/${assetId}/renditions`, {
    method: "POST",
    headers: { ...headers, "X-Generate-Renditions": RENDITION_SIZE },
  }).catch(() => null);

  const bytes = await fetchRendition(catalogId, assetId, headers);
  const imageId = await uploadToCdn(env, assetId, bytes, "");
  const config = JSON.parse(await loadConfigJson(env));
  const updated = updateAssetUrls(env.CF_IMAGES_HASH, config, assetId, imageId, Date.now());
  if (updated > 0) await saveConfig(env, config);
  return json({ success: true, assetId, imageId, updated });
}
