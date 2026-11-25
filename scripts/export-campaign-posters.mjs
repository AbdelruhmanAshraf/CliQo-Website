import { chromium } from 'playwright';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const output = new URL('../../output/cliqo-campaign-posters-2026-11-25/', import.meta.url);
const campaigns = JSON.parse(await readFile(new URL('../lib/campaign-assets.json', import.meta.url), 'utf8'));
await mkdir(new URL('assets/', output), { recursive: true });
for (const [source, target] of [
  ['../Fonts/forma-djr-arabic-deck-medium.otf', 'forma.otf'],
  ['../Fonts/itc-avant-garde-gothic-pro-bold.otf', 'avant-garde.otf'],
  ['../public/brand/2026-11-identity/wordmark-white.png', 'cliqo-wordmark.png'],
  ...campaigns.map(campaign => [`../public${campaign.art}`, `${campaign.id}.webp`]),
]) {
  await copyFile(new URL(source, import.meta.url), new URL(`assets/${target}`, output));
}

const tokens = await readFile(new URL('../app/brand-tokens.css', import.meta.url), 'utf8');
const layout = `
@font-face{font-family:Forma;src:url('assets/forma.otf');font-weight:500}
@font-face{font-family:Avant;src:url('assets/avant-garde.otf');font-weight:700}
*{box-sizing:border-box}
body{margin:0;background:var(--color-brand-primary);color:var(--color-on-primary);font:500 34px/1.45 Forma,sans-serif}
html[lang=en] body{font-family:Avant,sans-serif;font-weight:700}
article{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;gap:30px;width:1080px;height:1350px;padding:46px 52px}
.brand{display:flex;align-items:center;gap:24px}
.brand img{width:240px;height:auto}
.kicker{margin:0 0 5px;color:var(--color-brand-accent);font-size:30px}
h1{margin:0;font-size:clamp(48px,7vw,78px);line-height:1.13}
p{margin:12px 0 0}
figure{display:flex;flex-direction:column;min-height:0;margin:0;border-radius:22px;overflow:hidden;background:var(--color-surface-muted);color:var(--color-text)}
figure img{display:block;width:100%;min-height:0;flex:1;object-fit:contain;padding:12px}
figcaption{padding:10px 17px;font-size:25px}
footer{display:flex;align-items:center;justify-content:space-between;gap:20px}
.cta{padding:13px 22px;border-radius:12px;background:var(--button-accent-bg);color:var(--button-accent-fg);font-size:29px}
.slogan{font:700 20px/1.4 Avant,sans-serif;white-space:nowrap}
`;

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const index = [];
try {
  for (const locale of ['ar', 'en']) {
    const ar = locale === 'ar';
    const messages = JSON.parse(await readFile(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).Campaign;
    for (const { id, href } of campaigns) {
      const poster = messages[id];
      const title = `${poster.line1} ${poster.line2}`;
      const fileName = `${id}-${locale}`;
      const html = `<!doctype html>
<html lang="${locale}" dir="${ar ? 'rtl' : 'ltr'}">
<head><meta charset="utf-8"><title>${escape(title)}</title><style>${tokens}\n${layout}</style></head>
<body><article>
  <div class="brand"><img src="assets/cliqo-wordmark.png" alt="CliQo"></div>
  <header><p class="kicker">${escape(poster.kicker)}</p><h1>${escape(title)}</h1><p>${escape(poster.body)}</p></header>
  <figure><img src="assets/${id}.webp" alt="${escape(poster.alt)}"><figcaption>${ar ? 'موكاب استرشادي · QR للمعاينة' : 'Illustrative mockup · Preview QR'}</figcaption></figure>
  <footer><span class="cta" data-store-href="${escape(href)}">${escape(poster.cta)}</span><span class="slogan" lang="en" dir="ltr">One Click .. You’re There</span></footer>
</article></body></html>`;
      const file = new URL(`${fileName}.html`, output);
      await writeFile(file, html);
      const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
      await page.goto(file.href);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0));
      await page.screenshot({ path: fileURLToPath(new URL(`${fileName}-1080x1350.png`, output)) });
      await page.close();
      index.push(`<li><a href="${fileName}-1080x1350.png">${escape(title)} (${locale})</a> · <code>${escape(href)}</code></li>`);
      console.log(`Exported ${fileName}`);
    }
  }
} finally {
  await browser.close();
}
await writeFile(new URL('index.html', output), `<!doctype html><meta charset="utf-8"><title>CliQo campaign posters</title><h1>CliQo</h1><ul>${index.join('')}</ul>`);
