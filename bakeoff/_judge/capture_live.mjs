import { chromium } from 'playwright';
import fs from 'fs';
const out = '../_live';
const b = await chromium.launch({ channel: 'chrome' }).catch(()=>chromium.launch());
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const imgs = new Set();
p.on('response', r => { const u = r.url(); if (/\.(jpe?g|webp|png|avif)(\?|$)/i.test(u) || /smugmug|imagedelivery|lightroom|adobe/i.test(u) && r.request().resourceType()==='image') imgs.add(u); });
for (const [name,url] of [['home','https://infinitearchphoto.com/'],['portfolio','https://infinitearchphoto.com/portfolio'],['prints','https://infinitearchphoto.com/prints']]) {
  imgs.clear();
  await p.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(2500);
  for (let y=0;y<30000;y+=700){ await p.mouse.wheel(0,700); await p.waitForTimeout(120);} 
  await p.waitForTimeout(2000);
  const text = await p.evaluate(() => document.body.innerText);
  const html = await p.content();
  const links = await p.evaluate(() => [...document.querySelectorAll('a')].map(a => ({ text: a.innerText.trim(), href: a.href, cls: a.className })));
  const domImgs = await p.evaluate(() => [...document.querySelectorAll('img')].map(i => ({ src: i.currentSrc || i.src, alt: i.alt, w: i.naturalWidth, h: i.naturalHeight })));
  const bgs = await p.evaluate(() => [...document.querySelectorAll('*')].map(e => getComputedStyle(e).backgroundImage).filter(b => b && b.includes('url(')));
  fs.writeFileSync(`${out}/${name}.txt`, text);
  fs.writeFileSync(`${out}/${name}.rendered.html`, html);
  fs.writeFileSync(`${out}/${name}.json`, JSON.stringify({ links, domImgs, bgs, network: [...imgs] }, null, 1));
  await p.screenshot({ path: `${out}/${name}-1440.png`, fullPage: true });
  console.log(name, text.length, domImgs.length, bgs.length, imgs.size);
}
await b.close();
