import fs from 'fs'; import sharp from 'sharp';
const d = JSON.parse(fs.readFileSync('../_live/config.json'));
const H = d.cf.hash;
const known = new Set(Object.keys(JSON.parse(fs.readFileSync('../_live/catalog_probe.json'))));
const ids = new Set();
for (const f of Object.values(d.imgFolders)) f.images.forEach(i => ids.add(i));
for (const k of Object.keys(d.cf.assetMeta)) ids.add(k);
const res = {}; const list = [...ids].filter(i => !known.has(i));
const one = async (id) => { const u = `https://imagedelivery.net/${H}/${id}/public`; try { const r = await fetch(u); if (!r.ok) { res[id] = { status: r.status }; return; } const b = Buffer.from(await r.arrayBuffer()); const m = await sharp(b).metadata(); res[id] = { w: m.width, h: m.height, ratio: +(m.width/m.height).toFixed(3), file: d.cf.assetMeta[id]?.filename, inFolder: [...Object.values(d.imgFolders)].some(f => f.images.includes(id)) }; } catch (e) { res[id] = { err: String(e) }; } };
const q = [...list]; await Promise.all(Array.from({length: 12}, async () => { while (q.length) await one(q.shift()); }));
fs.writeFileSync('../_live/extra_probe.json', JSON.stringify(res, null, 1));
const rows = Object.entries(res).sort((a,b) => (b[1].ratio||0)-(a[1].ratio||0));
console.log('n', rows.length, 'ok', rows.filter(r => r[1].w).length);
for (const [k,v] of rows.slice(0,25)) console.log(k, JSON.stringify(v));
// flexible variant test
const t = await fetch(`https://imagedelivery.net/${H}/5c8cc859-971f-4424-b3e2-fc83cd9e1200/w=800`); console.log('flex', t.status);
for (const u of ['https://photos.smugmug.com/The-Platform/i-DHZZ7dn/0/MwNHNVRbhXQmdnfxgsdvB4nftBF2PdsXsWRBnxjr7/XL/Ghost%20Structure-XL.jpg','https://theinfinitearch.smugmug.com/The-Platform/i-DHZZ7dn']) { const r = await fetch(u, {redirect:'follow'}); console.log(r.status, u.slice(0,80)); }
