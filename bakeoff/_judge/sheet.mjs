import fs from 'fs'; import { chromium } from 'playwright';
const H='W2O7t84FW9eAHociDpBWSg';
const a = JSON.parse(fs.readFileSync('../_live/catalog_probe.json'));
const b = JSON.parse(fs.readFileSync('../_live/extra_probe.json'));
const items = [];
for (const [k,e] of Object.entries(a)) { const v=e.variants.cf_full; if (v?.w) items.push({k, f:e.filename, r:v.ratio, src:`https://imagedelivery.net/${H}/${k}/public`, p:'P'}); }
for (const [k,v] of Object.entries(b)) if (v.w) items.push({k, f:v.file, r:v.ratio, src:`https://imagedelivery.net/${H}/${k}/public`, p:v.inFolder?'F':'L'});
const html = `<html><body style="margin:0;background:#222;color:#eee;font:11px sans-serif;display:flex;flex-wrap:wrap;gap:6px;padding:6px">${items.map((it,i)=>`<div style="width:${Math.round(150*Math.min(it.r,2.8))}px"><img src="${it.src}" style="width:100%;display:block"><div>${i} ${it.p} ${it.f} ${it.r}<br>${it.k.slice(0,12)}</div></div>`).join('')}</body></html>`;
fs.writeFileSync('../_live/sheet.html', html); fs.writeFileSync('../_live/sheet_items.json', JSON.stringify(items,null,1));
const br = await chromium.launch(); const p = await br.newPage({viewport:{width:1400,height:900}});
await p.goto('file://'+process.cwd()+'/../_live/sheet.html'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1500);
await p.screenshot({path:'../_live/sheet.png', fullPage:true}); await br.close(); console.log(items.length);
