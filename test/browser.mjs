// The built file offline in Edge. First: python test/make.py. Usage: node test/browser.mjs <folder for pictures>
import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const dir = process.argv[2] ?? 'test', F = n => path.resolve('test/pdf/' + n), b = await chromium.launch({ channel: 'msedge' });
let ok = 0, bad = 0; const t = (n, a, e = true) => { JSON.stringify(a) === JSON.stringify(e) ? ok++ : (bad++, console.log('FAIL', n, JSON.stringify(a), 'expected', JSON.stringify(e))); };
async function page(o) {
  const c = await b.newContext({ offline: true, viewport: { width: 1240, height: 900 }, ...o }), p = await c.newPage(), err = [], req = []; p.setDefaultTimeout(60000);
  p.on('pageerror', e => err.push(String(e))); p.on('console', m => m.type() === 'error' && err.push(m.text())); p.on('request', r => /^(http|ws)/.test(r.url()) && req.push(r.url()));
  await p.goto(pathToFileURL(path.resolve('release/RestSpur.html')).href); const done = () => p.waitForFunction(() => !document.querySelector('#go').disabled && document.querySelector('#result .card'));
  const run = async (o, r, ...m) => { await p.setInputFiles('#original', F(o)); await p.setInputFiles('#release', F(r)); await p.setInputFiles('#more', m.map(F)); await p.click('#go'); await done(); };
  const list = q => p.locator(q).allInnerTexts(), over = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  return { c, p, err, req, run, done, list, over, sum: () => p.innerText('#sum'), cover: () => list('#cover mark'), hits: async () => (await list('#hits li')).map(s => s.replace(/\s+/g, ' ')), unread: () => list('#unread li') };
}
const d = await page({ locale: 'de-DE' }), ALL = ['Mira Testfeld', '12.03.1984, Musterweg 12', '0541 / 12 34 56', 'Testfelds'];
await d.p.click('#go'); t('no files', await d.p.locator('.bad').count(), 1);
await d.run('original.pdf', 'clean.pdf'); t('nothing left', [(await d.sum()).startsWith('Keine Spur'), (await d.p.innerText('#under')).includes('keine Freigabe'), await d.p.locator('#cover, #hits, #unread, #weak').count()], [true, true, 0]); t('list of removed passages', (await d.p.locator('#list li span').allTextContents()), ALL);
for (const f of ['black', 'white', 'picturebox', 'pattern', 'annotbox', 'ocr']) { await d.run('original.pdf', f + '.pdf'); t(f, await d.cover(), ALL); }
for (const k of [90, 180, 270]) { await d.run(`turned${k}o.pdf`, `turned${k}.pdf`); t('turned ' + k, await d.cover(), ALL); }
if (fs.existsSync(F('embedded.pdf'))) { await d.run('embeddedo.pdf', 'embedded.pdf'); t('embedded font', await d.cover(), ALL); }
await d.run('pieceso.pdf', 'pieces.pdf'); t('upright text', await d.cover(), ['Beispielmann']);
await d.run('original.pdf', 'marker.pdf'); t('a highlighter hides nothing', [await d.sum(), await d.p.locator('#cover').count()], ['In der geschwärzten Fassung fehlt kein Wort des Originals.', 0]);
await d.run('original.pdf', 'appended.pdf'); t('earlier version inside', [(await d.hits()).length, (await d.hits()).every(h => h.includes('Frühere Fassung'))], [5, true]);
await d.run('original.pdf', 'around.pdf', 'note.txt'); const h = await d.hits(); for (const w of ['(Verfasser)', 'Verfasser eines Kommentars', 'Linkadresse', 'Formularfeld', 'Dateieigenschaften', 'Lesezeichen', 'notiz.txt', 'liste.pdf · Seite 1', 'note.txt', 'Kommentar · Seite 1 Bitte']) t('around: ' + w, h.some(x => x.includes(w))); t('around: all', h.length, 12); t('unread picture named', (await d.unread()).some(x => x.includes('foto.png')));
await d.run('original.pdf', 'raster.pdf'); t('pictures are never called clean', [await d.sum(), (await d.unread()).length], ['Die geschwärzte Fassung enthält keinen lesbaren Text.', 2]);
await d.p.fill('#own', 'Mira Testfeld'); await d.p.setInputFiles('#more', F('note.txt')); await d.p.click('#go'); await d.done(); t('own words', [(await d.hits()).length, (await d.hits())[0].includes('note.txt')], [1, true]);
await d.p.setInputFiles('#more', []); await d.p.click('#go'); await d.done(); t('own words, nothing found, still not clean', (await d.sum()).includes('nicht alles war lesbar')); await d.p.fill('#own', '');
await d.run('original.pdf', 'locked.pdf'); t('locked', [(await d.list('.bad')).length, await d.p.locator('#sum').count()], [1, 0]);
await d.run('original.pdf', 'original.pdf'); t('same file twice', (await d.list('.bad'))[0].includes('dieselbe Datei'));
await d.run('original.pdf', 'clean.pdf', 'locked.pdf'); t('locked attachment is not clean', [(await d.sum()).startsWith('Im lesbaren Teil'), (await d.unread()).length], [true, 1]);
await d.run('longo.pdf', 'long.pdf'); t('80 pages', [(await d.hits()).length, (await d.hits())[0].includes('Seite 42')], [1, true]);
// a file chosen later never leaves the old result standing, and the check uses the new one
await d.p.setInputFiles('#original', F('original.pdf')); t('old result gone', await d.p.locator('#result *').count(), 0); await d.p.setInputFiles('#release', F('black.pdf')); await d.p.setInputFiles('#release', F('clean.pdf')); await d.p.click('#go'); await d.done(); t('newest file is checked', (await d.sum()).startsWith('Keine Spur'));
// names are text, not page code
const evil = path.resolve('test/pdf/evil.txt'); fs.writeFileSync(evil, '<img src=x onerror=alert(1)> Testfeld <b>x</b>'); await d.run('original.pdf', 'clean.pdf', 'evil.txt'); t('text stays text', [await d.p.locator('#result img, #result b').count(), (await d.hits()).length], [0, 1]);
await d.p.click('#demo'); await d.done(); await d.p.screenshot({ path: `${dir}/desk.png`, fullPage: true }); t('example', [await d.sum(), await d.cover(), (await d.hits()).length], ['Noch nicht herausgeben: 5 Stellen ansehen.', ['0541 / 12 34 56'], 4]);
await d.p.click('#lang'); t('English keeps the result', [await d.sum(), await d.p.getAttribute('html', 'lang')], ['Do not release yet: look at 5 places.', 'en']); await d.p.click('#lang');
await d.p.click('[data-out=copy]'); await d.p.waitForTimeout(200); t('copy says something', (await d.p.innerText('#said')).length > 4);
await d.p.emulateMedia({ media: 'print' }); t('print shows the result only', [await d.p.isVisible('#sum'), await d.p.isVisible('#form')], [true, false]); await d.p.emulateMedia({ media: null });
await d.p.click('#clear'); t('clear', [await d.p.locator('#result *').count(), (await d.list('.chosen')).join('')], [0, '']); t('no error, no request', [d.err, d.req], [[], []]);
const m = await page({ locale: 'en-GB', viewport: { width: 390, height: 844 }, colorScheme: 'dark' }); t('phone start', await m.over(), false); await m.p.click('#demo'); await m.done(); await m.p.screenshot({ path: `${dir}/phone.png`, fullPage: true }); t('phone example', [await m.sum(), await m.over()], ['Do not release yet: look at 5 places.', false]); t('phone: no error, no request', [m.err, m.req], [[], []]);
await b.close(); console.log(ok, 'ok', bad, 'failed'); process.exit(bad ? 1 : 0);
