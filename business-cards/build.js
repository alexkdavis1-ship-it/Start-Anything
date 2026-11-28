// Builds the print files and the preview page.
//   node build.js            -> print/*.svg + print/*.pdf, preview/*.png, fmv-cards.html
// Edit details.json first: name, title, phone, email, web.
const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');
const qrcode = require('qrcode-generator');
const Cards = require('./cards.js');

let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }

const ROOT = __dirname;
const NM = path.join(ROOT, 'node_modules', '@fontsource');
const details = JSON.parse(fs.readFileSync(path.join(ROOT, 'details.json'), 'utf8'));

// ---------- text -> outlines ----------
const fontCache = {};
function fontFile(f, w) {
  if (f === 'Anton') return path.join(NM, 'anton/files/anton-latin-400-normal.woff');
  if (f === 'Plex') return path.join(NM, `ibm-plex-mono/files/ibm-plex-mono-latin-${w}-normal.woff`);
  return path.join(NM, `archivo/files/archivo-latin-${w}-normal.woff`);
}
function font(f, w) {
  const file = fontFile(f, w);
  if (!fontCache[file]) fontCache[file] = opentype.loadSync(file);
  return fontCache[file];
}
function outline(str, x, y, o) {
  const fnt = font(o.f, o.w);
  const glyphs = fnt.stringToGlyphs(str);
  const scale = o.s / fnt.unitsPerEm;
  const ls = (o.ls || 0) * o.s;
  const adv = glyphs.map((g, i) => g.advanceWidth * scale +
    (i < glyphs.length - 1 ? fnt.getKerningValue(g, glyphs[i + 1]) * scale + ls : 0));
  const width = adv.reduce((a, b) => a + b, 0);
  let cx = o.a === 'middle' ? x - width / 2 : o.a === 'end' ? x - width : x;
  let d = '';
  glyphs.forEach((g, i) => { d += g.getPath(cx, y, o.s).toPathData(3); cx += adv[i]; });
  return d;
}

const printEnv = { mode: 'print', outline, qrcode };
const mockEnv = { mode: 'mock', qrcode };

// ---------- output ----------
const PRINT = path.join(ROOT, 'print');
const PREVIEW = path.join(ROOT, 'preview');
fs.mkdirSync(PRINT, { recursive: true });
fs.mkdirSync(PREVIEW, { recursive: true });

const fontFaces = [
  ['Anton', 400, fontFile('Anton', 400)],
  ...[500, 600, 700, 800].map(w => ['Archivo', w, fontFile('Archivo', w)]),
  ...[500, 700].map(w => ['IBM Plex Mono', w, fontFile('Plex', w)])
].map(([fam, w, file]) => `@font-face{font-family:'${fam}';font-weight:${w};src:url(file://${file}) format('woff')}`).join('\n');

const pageDoc = (svgs, W, H) => `<!doctype html><html><head><meta charset="utf-8"><style>
@page{size:${W}mm ${H}mm;margin:0}html,body{margin:0;padding:0}
.p{width:${W}mm;height:${H}mm;break-after:page;overflow:hidden}.p:last-child{break-after:auto}
.p svg{display:block;width:${W}mm;height:${H}mm}</style></head><body>${svgs.map(s => `<div class="p">${s}</div>`).join('')}</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const made = [];

  for (const [key, f] of Object.entries(Cards.FACES)) {
    const S = f.size;
    const b = S.bleed || 0;
    const W = +(S.w + 2 * b).toFixed(3), H = +(S.h + 2 * b).toFixed(3);

    // mock preview PNG (for the README)
    const mock = Cards.render(key, details, mockEnv, f.pages ? f.pages - 1 : undefined);
    const tmp = path.join(PREVIEW, '_tmp.html');
    fs.writeFileSync(tmp, `<!doctype html><html><head><meta charset="utf-8"><style>${fontFaces}html,body{margin:0;background:#E9E4D8}div{display:inline-block;padding:24px}svg{display:block;width:${S.w * 8}px;filter:drop-shadow(0 6px 12px rgba(0,0,0,.25))}</style></head><body><div>${mock}</div></body></html>`);
    await page.goto('file://' + tmp);
    await page.evaluate(() => document.fonts.ready);
    fs.unlinkSync(tmp);
    await page.locator('div').screenshot({ path: path.join(PREVIEW, `${key}.png`) });

    if (f.previewOnly) continue;

    // print SVG(s) + PDF
    const svgs = f.pages
      ? Array.from({ length: f.pages }, (_, i) => Cards.render(key, details, printEnv, i))
      : [Cards.render(key, details, printEnv)];
    if (f.pages) {
      svgs.forEach((s, i) => fs.writeFileSync(path.join(PRINT, `flipbook-page-${String(i + 1).padStart(2, '0')}.svg`), s));
    } else {
      fs.writeFileSync(path.join(PRINT, `${key}.svg`), svgs[0]);
    }
    await page.setContent(pageDoc(svgs, W, H));
    const pdfName = f.pages ? 'flipbook-24-pages.pdf' : `${key}.pdf`;
    await page.pdf({ path: path.join(PRINT, pdfName), width: W + 'mm', height: H + 'mm', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    made.push(`${pdfName}  ${W} x ${H} mm${b ? ' (incl. 3.175 mm bleed)' : ' (no bleed, dieline included)'}`);
  }

  // proof sheet of print files (flat layer colors) for a quick visual check
  const proof = Object.entries(Cards.FACES).filter(([, f]) => !f.previewOnly)
    .map(([key, f]) => `<figure><figcaption>${key}</figcaption>${Cards.render(key, details, printEnv, f.pages ? 10 : undefined)}</figure>`).join('');
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.setContent(`<!doctype html><html><head><style>body{margin:0;padding:20px;background:#ddd;font:12px monospace;display:flex;flex-wrap:wrap;gap:20px}figure{margin:0;background:#fff}figure svg{display:block;width:${(Cards.LAND.w + 6.35) * 4}px;height:auto}figcaption{padding:4px}</style></head><body>${proof}</body></html>`);
  await page.screenshot({ path: path.join(PREVIEW, '_print-proof.png'), fullPage: true });

  await browser.close();

  // preview page (artifact)
  const tpl = fs.readFileSync(path.join(ROOT, 'page.template.html'), 'utf8');
  const cardsSrc = fs.readFileSync(path.join(ROOT, 'cards.js'), 'utf8');
  fs.writeFileSync(path.join(ROOT, 'fmv-cards.html'), tpl.replace('/*@CARDS_JS@*/', () => cardsSrc));

  console.log('Print files:\n  ' + made.join('\n  '));
})().catch(e => { console.error(e); process.exit(1); });
