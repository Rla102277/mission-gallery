import fs from 'fs'; import sharp from 'sharp';
const cat = JSON.parse(fs.readFileSync('../_live/catalog_raw.json'));
const out = {};
const jobs = [];
for (const [k,e] of Object.entries(cat)) {
  out[k] = { ...e, variants: {} };
  const urls = { ...e.sizes };
  if (urls.xlarge?.includes('imagedelivery')) { const base = urls.xlarge.replace(/\/hero$/, ''); for (const v of ['thumb','cover','hero','full','public']) urls['cf_'+v] = base + '/' + v; }
  for (const [name,u] of Object.entries(urls)) jobs.push(async () => {
    try { const r = await fetch(u); const buf = Buffer.from(await r.arrayBuffer());
      if (!r.ok) { out[k].variants[name] = { url: u, status: r.status }; return; }
      const m = await sharp(buf).metadata();
      out[k].variants[name] = { url: u, w: m.width, h: m.height, bytes: buf.length, fmt: m.format, ratio: +(m.width/m.height).toFixed(4) };
      if (name==='xlarge' || name==='cf_hero') fs.writeFileSync(`../_live/probe/${k.replace(/[^\w-]/g,'_')}.jpg`, buf);
    } catch (err) { out[k].variants[name] = { url: u, err: String(err) }; }
  });
}
const pool = async (n) => { while (jobs.length) { const j = jobs.shift(); await j(); } };
await Promise.all(Array.from({length: 10}, pool));
fs.writeFileSync('../_live/catalog_probe.json', JSON.stringify(out, null, 1));
for (const [k,e] of Object.entries(out)) console.log(k.slice(0,22).padEnd(22), (e.filename||'').slice(0,28).padEnd(28), Object.entries(e.variants).map(([n,v]) => `${n}:${v.w?`${v.w}x${v.h}(${v.ratio}) ${Math.round(v.bytes/1024)}k`:v.status||v.err}`).join('  '));
