# The Infinite Arch - Photography Portfolio CMS

## Overview
JSON-config-driven CMS photography platform with a block-rendered page system and Wix-like admin page builder.

## Architecture
- **Frontend**: Block-rendered pages — thin HTML shells load blocks from config via `block-renderer.js`
- **Admin Panel**: `admin/index.html` — single-page admin for managing pages (block editor), portfolio works with gallery hierarchy, navigation, site settings, photos, and Cloudflare images
- **Config Storage**: PostgreSQL database (`site_config` table with JSONB column) — persists across deployments. Dev and production use SEPARATE databases (changes made in the live admin exist only in prod config, and vice versa)
- **Photo Hosting**: Cloudflare Images (sole image server)
- **Server**: Express with multer — proxies uploads to Cloudflare Images API (protects API token)
- **Authentication**: Clerk session cookies with a local `users` table bridge and server-side admin email allowlist
- **Build**: `script/build.cjs` copies static files to `dist/public/` and creates `dist/index.cjs` Express server

## Block Renderer System (Phase 1 Complete)
Pages are thin HTML shells that:
1. Load `tia-data.js` and `block-renderer.js`
2. Fetch config from `/api/config`
3. Get blocks for the page via `state.pages[slug].blocks` or fall back to `BlockRenderer.defaultBlocks(slug)`
4. Render blocks into `#pageBlocks` div via `BlockRenderer.render(blocks, state)`
5. Call `BlockRenderer.initReveals()` for scroll animations
6. Load `components.js` (nav/footer) and `tia.js` (page transitions)

### Block Types (22 total)
- `hero` — Full-screen hero (variants: wordmark, standard, centered, masthead)
- `text` — Eyebrow + heading + body + CTA (variants: default, pull-quote, article)
- `divider` — Decorative star divider
- `collections-grid` — 2×2 portfolio work tiles (dark gradients, cream text)
- `featured-list` — Numbered feature items with tags
- `process-grid` — Numbered step cards
- `callout` — Bordered card with gold accent (like Hope Hike)
- `services-grid` — Service cards with pricing
- `newsletter` — Email signup form
- `quote` — Centered quote with attribution
- `stats-bar` — Row of stat items
- `image-text` — Side-by-side image + text
- `photo-grid` — Grid of photos (2/3/4 columns)
- `details-list` — Vertical list of detail items
- `badge` — Bordered text badge
- `email-link` — Styled mailto link
- `purpose-quote` — Italic quote with border
- `back-link` — Return home link
- `portfolio-statement` — Two-column artist statement (eyebrow+title+rule+byline left, quote+body+signature right)
- `gear-strip` — Dark strip showing camera gear items
- `work-block` — Side-by-side image+text for portfolio works (auto-generates from portfolioWorks, alternating layout/dark variants)
- `inquiry` — Dark section with eyebrow, title, subtitle, CTA button

### Default Block Seeds
Each page has hardcoded default blocks in `BlockRenderer.PAGE_DEFAULTS`:
- `home` — 11 blocks (hero wordmark, philosophy, dividers, collections, featured, process, callout, services, newsletter, quote)
- `portfolio` — 4 blocks (portfolio-statement, gear-strip, work-block auto, inquiry)
- `about` — 5 blocks (masthead, pull-quote, divider, article, quote)
- `prints` — 4 blocks (centered hero, details, badge, back-link)
- `hope-hike` — 4 blocks (centered hero, stats, purpose-quote, back-link)
- `contact` — 3 blocks (centered hero, email-link, back-link)

## Design System

The public site wears the Almanac, the same look as The Next Path (findthenextpath.com): a letterpress almanac kept on the workbench. One reading column on cream paper (#F2EDE3, ink #15201A), a 1px keyline frame round every photograph, a diamond rule between sections, italic over-lines, IM Fell English SC for display (never forced to capitals) and Libre Caslon Text for reading, self-hosted in `assets/fonts/` (SIL OFL). Ember #A04A10 marks display accents on paper; trail orange #E8833A only on the dark band and in the arch mark. The signature projects list is the one dark band; the lightbox is a dark viewing room.

The one difference from The Next Path: where it prints woodcuts, this site prints Randy's real photographs, in true color and at their own shape (never filtered, never cropped; panoramics stay 65:24). The title photograph prints in once (clip reveal), off under reduced motion.

Styles: `assets/css/almanac.css`, loaded last on every public page (it overrides tia.css, blocks.css and the gallery pages' inline styles). Markup: `assets/js/block-renderer.js` (every block type and field unchanged) and `assets/js/components.js` (masthead and footer). Public copy never uses em dashes. Preserve focus indicators, skip navigation, 44px tap targets, reduced motion. Admin and sign-in are separate.

## Key Files
- `index.html` — Homepage thin shell (block-driven)
- `pages/portfolio.html` — Portfolio page thin shell (block-driven, artist statement + work blocks + inquiry)
- `pages/galleries.html` — Galleries page (4-level Lightroom-style drill-down: Collection Sets → Collections → Folders → Photos)
- `pages/about.html` — Artist Statement thin shell (block-driven)
- `pages/prints.html` — Prints thin shell (block-driven)
- `pages/hope-hike.html` — Hope Hike thin shell (block-driven)
- `pages/contact.html` — Contact thin shell (block-driven)
- `pages/gallery.html` — Interactive gallery viewer (special-purpose, not block-driven)
- `admin/index.html` — Admin panel: PIN-protected (PIN stored privately)
- `assets/js/block-renderer.js` — Block renderer engine with 22 block types + default seeds + initReveals()
- `assets/js/tia-data.js` — TIA data layer v8 (helpers: getPageBlocks, getPageMeta, getAllGalleries, getWorkById, getGalleryPhotos)
- `assets/js/tia.js` — Frontend site logic (scroll effects, mobile menu, page transitions)
- `assets/js/components.js` — Injects shared nav and footer across all pages (reads from config for dynamic nav/footer)
- `assets/css/tia.css` — Older global styles (tokens are overridden by almanac.css)
- `assets/css/almanac.css` — The Almanac look, loaded last on every public page
- `assets/css/blocks.css` — All block type CSS with responsive breakpoints
- `server/index.ts` — Express server with CF API proxy + config endpoints + static files
- `script/build.cjs` — Production build script

## Data Model (STATE / Config JSON)
- `pages` — Object keyed by slug: `{ title, metaDescription, blocks: [{ id, type, data }] }`
- `portfolioWorks` — Array of Collection Set objects: `{ id, title, subtitle, type, description, camera, location, format, coverAssetId, featuredImageId, galleries: [{ id, title, subtitle, coverAssetId, legacySeriesId, photos: [], folders: [{ id, title, coverAssetId, photos: [] }] }] }` — auto-seeded with 4 defaults if empty
- `siteSettings` — `{ siteName, tagline, footerQuote, footerAttr, email }`
- `navigation` — `[{ label, href, visible }]`
- `series` — Gallery metadata keyed by series ID (legacy)
- `photos` — Photo arrays keyed by series ID (legacy CF Image IDs)
- `prints` — Array of CF image IDs marked as available prints
- `home` — Homepage slot assignments (`{ hero_bg: cfImageId }`)
- `imgFolders` — Virtual folder organization
- `cf` — `{ hash, assetMeta: { cfImageId: { id, filename, exif } } }`

## Server API Endpoints
- `POST /api/images/upload` — Upload image via multer → Cloudflare Images API
- `DELETE /api/images/:id` — Delete image from Cloudflare Images
- `GET /api/images/list` — List all Cloudflare Images with pagination
- `GET /api/images/config` — Returns CF delivery hash for URL building
- `GET /api/config` — Read site configuration JSON
- `POST /api/config` — Write site configuration JSON
- `POST /api/ai/enrich` — AI text enrichment via Anthropic Claude (PIN-authenticated, X-Admin-Pin header required)
- `POST /api/adobe/token`, `/api/adobe/refresh-token`, `GET /api/adobe/client-id`, `GET /api/adobe/test-token` — Adobe Lightroom OAuth (admin-guarded)
- `GET /api/lightroom/cdn-status` — Reports whether Cloudflare Images env vars are configured (admin-guarded)
- `POST /api/lightroom/push` — Pull 2048px Lightroom rendition → upload to Cloudflare Images (id `lr-{assetId}`) → write photo object into config destinations (requires X-Lightroom-Token header; admin-guarded)
- `POST /api/lightroom/resync` — Regenerate + re-upload a pushed asset, refresh its URLs everywhere in config with `?v=` cache-bust (admin-guarded)

## Lightroom Integration
- **Connect**: `/test/lightroom` connect page; tokens in browser localStorage, auto-refreshed; server holds client secret only
- **Browse**: Admin → Images tab → Lightroom source toggle — albums → asset grid (authorized blob thumbnails), multi-select
- **Push**: "Push N to..." or "Push Entire Album to..." → multi-destination checkboxes (collections + folders) → sequential per-asset push with progress; config written server-side, admin reloads state after
- **Resync**: select already-pushed assets → Resync button re-pulls fresh renditions and cache-busts all config references
- **Rule**: never serve images live from Lightroom — public pages serve only imagedelivery.net URLs from config

## AI Text Enrichment
- **Integration**: Replit AI Integrations for Anthropic (no API key needed, billed to Replit credits)
- **Endpoint**: `POST /api/ai/enrich` with `X-Admin-Pin` header for auth
- **Modes**: enrich (improve existing), generate (write from scratch), shorten, expand
- **Fields**: All text fields on portfolio works, galleries, and standalone series
- **UI**: Gold sparkle button next to enrichable fields, dropdown menu with 4 modes, loading spinner during API call

## Admin Panel Features
- **Portfolio tab**: Works with expandable gallery hierarchy — create/edit/reorder/delete works, add/edit/reorder/delete galleries, import default galleries into works, upload/assign photos to galleries, set gallery covers, inline editors with AI enrichment
- **Images tab**: Browse all CF images, organize into folders, assign to galleries (under portfolio works), set as portfolio cover, mark as print, assign to legacy series, upload, delete, EXIF display on cards
- **Pages tab**: Page builder — select page (Home/Portfolio/About/Prints/Hope Hike/Contact + custom pages), view/add/edit/reorder/duplicate/delete blocks with type-specific form editors, page title & meta description, image picker integration
- **Add Page**: "+ Add Page" button in the Pages tab — form with name, auto slug (validated: lowercase/hyphens, unique, reserved-slug blocklist), add-to-nav checkbox + optional position, starter template (blank or clone existing page). Creates `config.pages[slug]` + nav entry `{href:"/pages/{slug}.html", label, visible:true}` together, saved via POST /api/config. Custom pages get View Page + Delete Page (delete also removes the nav entry). Custom pages have NO physical HTML file — the server serves `/pages/{slug}.html` dynamically from config via a generic block-shell route registered after express.static (physical shells win)
- **Settings tab**: Site settings (name, tagline, footer quote/attribution, email), navigation editor, Cloudflare connection status
- **Story Pages**: Images tab cards have a "Story Page" button → modal (enable toggle, storyTitle with auto-slug, editable slug with uniqueness check, storyBody, location/camera/year). Fields stored per-image on `config.cf.assetMeta[imageId]` (hasStoryPage, slug, storyTitle, storyBody, location, camera, year). Server serves `/work/{slug}` server-rendered (SEO: title/meta/og:image/JSON-LD VisualArtwork) for images with hasStoryPage=true; designed "Not on view" 404 otherwise. Reads sale fields (saleType/editionSize/editionsSold/printSizes/printMasterRef) if present — edition status display + inquiry-only buy (mailto prefilled; Stripe = TODO back-half, never mutates editionsSold). Lightboxes show "View Story →" via `TIA.storyFor/storyUrl`. `/sitemap.xml` lists core + custom pages + /work/ slugs

## Image Metadata Editor
- **Entry**: "Edit Metadata" button on every card in the Images tab (both library and Lightroom grids) opens a single grouped modal (replaces old Story Page modal; `openStoryEditor` aliases `openMetaEditor`)
- **Groups**: Display (title, caption, altText, location, camera, year) · Story Page (enable, storyTitle, slug, storyBody — same validation/collision rules as before) · Sale (saleType none/open/limited, editionSize, editionsSold READ-ONLY, printSizes as "Label | Price" lines, printMasterRef read-only status) · header shows filename, CF id, and all gallery/folder appearances
- **AI enrichment**: title, caption, altText, storyTitle, storyBody have gold sparkle AI buttons (type 'meta' in runAi; reads/writes modal inputs only, keyed by storyEditingId; storyTitle regenerates slug). Server sends `context.entity='photo'` → photo-specific prompt hints for these fields (photo title hint only applies when entity=photo, so work/gallery/page titles are unaffected)
- **Canonical store**: `config.cf.assetMeta[imageId]`; on save, shared display fields (title/caption/altText) are propagated onto every embedded photo object in portfolioWorks galleries/folders matched by imageKey/assetId (`metaPropagate`), toast reports "Updated in N places". editionsSold/printMasterRef are never written from this UI
- **Bulk edit**: select 2+ images in library mode → "Edit N Images" toolbar button → modal with per-field Apply checkboxes (location, camera, year, saleType, printSizes with add/replace mode); unchecked fields are never touched
- **Filter bar** (library mode only, above grid): text search (filename/title/gallery) + dropdown (All / Missing alt text / Missing story / Marked for sale), shows "X of Y shown"; Select All respects the active filter; SALE badge on cards with saleType set
- **Public wiring**: `TIA._mapPhotoIds` merges assetMeta title/caption/altText (as metaTitle/caption/alt); galleries.html uses metaTitle for display titles and altText for alt attributes, escaped via `escGal()`

## Portfolio & Gallery Hierarchy System (Lightroom-style)
Galleries page supports 4-level Lightroom-style hierarchy via URL params:
- **Collection Sets grid** (default): 2×2 tile grid from portfolioWorks
- **Collection Set detail** (`?work=WORK_ID`): Hero + info bar + collection cards grid
- **Collection detail** (`?work=WORK_ID&gallery=GAL_ID`): If has folders → folder cards grid + unsorted photos; if no folders → photo grid + lightbox
- **Folder view** (`?work=WORK_ID&gallery=GAL_ID&folder=FLD_ID`): Hero + photo grid + lightbox

Portfolio page is a separate block-driven page showing artist statement, gear strip, work blocks with cover images, and print inquiry section.

Admin terminology: Collection Sets (works), Collections (galleries), Folders (new sub-level under collections). Folders support upload, library assignment, cover photos, reordering, and move-photo-to-folder from collection root.

## Environment Variables
- `CF_ACCOUNT_ID` — Cloudflare account ID
- `CF_IMAGES_TOKEN` — Cloudflare Images API token (secret)
- `CF_IMAGES_HASH` — Cloudflare Images delivery hash
- `SESSION_SECRET` — Session secret
- `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` — Replit-managed Clerk credentials

## Deployment
- Target: autoscale
- Build: `node script/build.cjs`
- Run: `node dist/index.cjs`

## GitHub
- Repository: `Rla102277/mission-gallery`
- Integration connected via Replit GitHub connector
