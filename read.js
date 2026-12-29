// Reads a PDF with pdf.js: page texts, which letters can be seen, and everything around the pages.
import { words, garbled, states, neat, low } from './core.js';

const MAX_PAGES = 300;
let pdfjs = null;
async function library() {
  if (!pdfjs) { pdfjs = await import('./vendor/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href; }
  return pdfjs;
}
const open = async bytes => (await library()).getDocument({ data: bytes.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;

// The text of a page and, for every letter, the piece of text it came from.
async function pageText(page) {
  const c = await page.getTextContent(), parts = []; let text = '';
  for (const it of c.items) { if (it.str === undefined) continue; if (it.str) parts.push({ at: text.length, it }); text += it.str + (it.hasEOL ? '\n' : ''); }
  return { text, parts };
}
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
// How wide every letter of every font is, from the drawing commands.
function widths(ops, OPS) {
  const fonts = new Map(); let f = null, stack = [];
  ops.fnArray.forEach((fn, i) => {
    const a = ops.argsArray[i]; if (fn === OPS.save) stack.push(f); else if (fn === OPS.restore) f = stack.pop() ?? f;
    else if (fn === OPS.setFont) { f = a[0]; if (!fonts.has(f)) fonts.set(f, new Map()); }
    else if (fn === OPS.showText && f) for (const g of a[0]) if (g?.unicode && g.width > 0) { const l = [...neat(g.unicode)]; for (const c of l) if (!fonts.get(f).has(c)) fonts.get(f).set(c, g.width / l.length); }
  });
  return (font, s) => { const w = fonts.get(font), one = c => w?.get(c) ?? w?.get(neat(c)) ?? (c === ' ' ? 278 : 550); let n = 0; for (const c of s) n += /[\p{M}\u200B-\u200F]/u.test(c) ? 0 : one(c); return n; };
}

// Draws the page and looks at the place of every word: one single colour there means nobody can see it.
async function see(page, text, parts, size) {
  const lib = await library(), one = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: Math.min(2, Math.sqrt(9e6 / (one.width * one.height))) }), cv = canvas(Math.ceil(v.width), Math.ceil(v.height)), g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); await page.render({ canvasContext: g, canvas: cv, viewport: v }).promise;
  const px = g.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height, off = new Uint8Array(text.length), looks = []; let all = 0, unseen = 0;
  const shape = (x0, y0, x1, y1) => { // the grey values there, with a small margin
    x0 = Math.round(x0) - M; y0 = Math.round(y0) - M; const w = Math.round(x1) + M - x0, h = Math.round(y1) + M - y0, s = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x0 + x, Y = y0 + y, i = (Y * W + X) * 4; s[y * w + x] = X < 0 || Y < 0 || X >= W || Y >= H ? 255 : (px[i] + px[i + 1] + px[i + 2]) / 3; } return { w, h, s };
  };
  const flat = (x0, y0, x1, y1) => {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W, Math.max(Math.ceil(x1), x0 + 2)); y1 = Math.min(H, Math.max(Math.ceil(y1), y0 + 2)); if (x0 >= x1 || y0 >= y1) return true; // outside the page
    const lo = [255, 255, 255], hi = [0, 0, 0]; for (let y = y0; y < y1; y++) for (let x = x0, i = (y * W + x0) * 4; x < x1; x++, i += 4) for (let k = 0; k < 3; k++) { const q = px[i + k]; if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q; }
    return Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) <= 12;
  };
  for (const { at, it } of parts) {
    const m = lib.Util.transform(v.transform, it.transform), len = Math.hypot(m[0], m[1]) || 1, h = Math.hypot(m[2], m[3]) || len, u = [m[0] / len, m[1] / len], up = [m[2] / h, m[3] / h], wide = it.width * v.scale;
    const total = size(it.fontName, it.str) || 1, x = n => wide * size(it.fontName, it.str.slice(0, n)) / total;
    for (const w of it.str.matchAll(/[\p{L}\p{M}\p{N}\u00AD\u200B-\u200F]+/gu)) {
      if (!neat(w[0])) continue; const a = x(w.index), b = x(w.index + w[0].length), pad = (b - a) * 0.08, P = [[a + pad, 0.06 * h], [b - pad, 0.06 * h], [a + pad, 0.45 * h], [b - pad, 0.45 * h]].map(([s, t]) => [m[4] + u[0] * s + up[0] * t, m[5] + u[1] * s + up[1] * t]), xs = P.map(p => p[0]), ys = P.map(p => p[1]);
      const R = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], from = at + w.index, to = from + w[0].length;
      all++; if (flat(...R)) { unseen++; off.fill(1, from, to); } else looks.push({ key: low(w[0]), from, to, x: R[0] / v.scale, y: R[1] / v.scale, shape: shape(...R) });
    }
  }
  const blank = flat(0, 0, W, H), hidden = (from, to) => { let any = false; for (let i = from; i < to; i++) if (/[\p{L}\p{N}]/u.test(text[i])) { any = true; if (!off[i]) return false; } return any; };
  cv.width = cv.height = 0; return { hidden, blank, share: all ? unseen / all : 0, all, off, looks, size: [Math.round(one.width), Math.round(one.height)] };
}
const M = 3;
function alikeAt(a, b, dx, dy) { // 1 = same picture, 0 = nothing in common
  const w = Math.min(a.w, b.w) - 2 * M, h = Math.min(a.h, b.h) - 2 * M, n = w * h; let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = a.s[(y + M) * a.w + x + M], q = b.s[(y + M + dy) * b.w + x + M + dx]; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; }
  const va = aa - sa * sa / n, vb = bb - sb * sb / n; return va > 0 && vb > 0 ? (ab - sa * sb / n) / Math.sqrt(va * vb) : 0;
}
// The same word at the same place in both files, but it looks quite different: something lies over it, even if it is not one colour.
function compareLooks(original, release) {
  if (!original.looks || !release.looks || original.size.join() !== release.size.join()) return 0;
  const at = new Map(); for (const l of original.looks) at.set(l.key, [...(at.get(l.key) ?? []), l]); let n = 0;
  for (const l of release.looks) {
    const o = at.get(l.key)?.find(o => Math.abs(o.x - l.x) < 1 && Math.abs(o.y - l.y) < 1); if (!o || o.to - o.from !== l.to - l.from) continue;
    let best = alikeAt(o.shape, l.shape, 0, 0); // the letters may sit a little differently because the line was written in other pieces
    for (let dy = -M; dy <= M && best < 0.5; dy++) for (let dx = -M; dx <= M && best < 0.5; dx++) best = Math.max(best, alikeAt(o.shape, l.shape, dx, dy));
    if (best < 0.5) { release.off.fill(1, l.from, l.to); n++; }
  }
  return n;
}

// file: {name, bytes}. Returns {name, pages, around: surfaces, unread: [{t, n, x}], pictures: [page numbers]}.
async function readPdf(file, { look = true, extras = true, step = () => {}, deep = 0 } = {}) {
  const out = { name: file.name, pages: [], around: [], unread: [], pictures: [] }, add = (place, text, n, name) => { if (text && String(text).trim()) out.around.push({ file: file.name, place, n, name, text: String(text), loose: place !== 'comment' && place !== 'field' }); };
  let doc; try { doc = await open(file.bytes); } catch (e) { out.unread.push({ t: /password/i.test(e?.name + e?.message) ? 'locked' : 'broken' }); return out; }
  const { OPS } = await library();
  if (doc.numPages > MAX_PAGES) out.unread.push({ t: 'long', x: MAX_PAGES });
  for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
    step(n, doc.numPages); let page;
    try {
      page = await doc.getPage(n); const { text, parts } = await pageText(page), p = { text };
      if (garbled(text)) out.unread.push({ t: 'codes', n });
      if (look) {
        const list = await page.getOperatorList(), s = await see(page, text, parts, widths(list, OPS)); p.hidden = s.hidden; p.share = s.share; p.count = s.all; p.off = s.off; p.looks = s.looks; p.size = s.size;
        if (!/[\p{L}\p{N}]/u.test(text)) { if (!s.blank) { out.unread.push({ t: 'notext', n }); p.dark = true; } }
        else { const ops = list.fnArray; if (ops.some(f => f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject || f === OPS.paintImageXObjectRepeat || f === OPS.paintInlineImageXObjectGroup || f === OPS.paintImageMaskXObject || f === OPS.paintImageMaskXObjectGroup || f === OPS.paintImageMaskXObjectRepeat || f === OPS.paintSolidColorImageMask)) out.pictures.push(n); }
      }
      out.pages.push(p);
      if (extras) for (const a of await page.getAnnotations()) {
        if (a.subtype === 'Popup') continue; // repeats its comment
        add('comment', [a.contentsObj?.str, a.richText?.str].filter(Boolean).join('\n'), n); add('commentBy', a.titleObj?.str, n); add('link', a.url ?? a.unsafeUrl, n);
        const val = Array.isArray(a.fieldValue) ? a.fieldValue.join(' ') : a.fieldValue; add('field', val, n); add('fieldName', [a.fieldName, a.alternativeText].filter(Boolean).join(' '), n);
        if (a.file) await attached(a.file, a.fileId, n);
      }
      if (extras) { const walk = o => { if (!o) return; add('alt', o.alt, n); (o.children ?? []).forEach(walk); }; walk(await page.getStructTree()); }
    } catch (e) { out.unread.push({ t: 'page', n }); if (out.pages.length < n) out.pages.push({ text: '' }); }
    page?.cleanup();
  }
  async function attached(a, id, n) { // an embedded file is read like the others, or named as not read
    const name = a.filename || a.rawFilename || String(id), full = `${file.name} › ${name}`; add('attachedName', name, n); add('attachedText', a.description, n); let bytes = a.content;
    try { bytes ??= await doc.getAttachmentContent(id); } catch { bytes = null; }
    if (deep >= 2 || !bytes?.length) { out.unread.push({ t: 'attachment', x: name }); return; }
    const inner = await readAny({ name: full, bytes }, { look, step, deep: deep + 1 }); out.inner = [...(out.inner ?? []), inner];
  }
  if (extras) {
    add('fileName', file.name.split(' › ').at(-1));
    try {
      const meta = await doc.getMetadata(), { info = {} } = meta; if (info.IsXFAPresent) out.unread.push({ t: 'xfa' }); for (const k of ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer']) add('property', info[k], undefined, k);
      for (const [k, x] of Object.entries(info.Custom ?? {})) add('property', typeof x === 'string' ? x : '', undefined, k);
      const xmp = meta.metadata?.getRaw?.() ?? ''; add('xmp', xmp.replace(/<\?xpacket[^>]*>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(+c)).replace(/&amp;/g, '&'));
    } catch { out.unread.push({ t: 'properties' }); }
    try { const walk = l => { for (const o of l ?? []) { add('bookmark', o.title); walk(o.items); } }; walk(await doc.getOutline()); } catch { out.unread.push({ t: 'bookmarks' }); }
    try { const all = await doc.getAttachments() ?? new Map(); for (const [k, a] of all instanceof Map ? all : Object.entries(all)) await attached(a, k); } catch { out.unread.push({ t: 'attachments' }); }
    if (deep === 0) { // earlier states that are still inside the file
      const now = countWords(out.pages);
      for (const [i, end] of states(file.bytes).entries()) {
        const old = await readPdf({ name: file.name, bytes: file.bytes.subarray(0, end) }, { look: false, extras: false, deep: 3 });
        if (old.unread.some(u => u.t === 'broken' || u.t === 'locked' || u.t === 'page')) { out.unread.push({ t: 'older', x: i + 1 }); continue; }
        const left = new Map(now), more = old.pages.some(p => words(p.text).some(w => { const k = left.get(w.key) ?? 0; left.set(w.key, k - 1); return k <= 0; }));
        if (more) { out.older = (out.older ?? 0) + 1; old.pages.forEach((p, k) => out.around.push({ file: file.name, place: 'older', n: k + 1, name: String(i + 1), text: p.text, loose: false })); }
      }
    }
  }
  await doc.destroy?.(); return out;
}
const countWords = pages => { const c = new Map(); for (const p of pages) for (const w of words(p.text)) c.set(w.key, (c.get(w.key) ?? 0) + 1); return c; };

// PDF and plain text; everything else is named as not read.
async function readAny(file, opt = {}) {
  const head = String.fromCharCode(...file.bytes.subarray(0, 1024));
  if (head.includes('%PDF-')) return readPdf(file, opt);
  const out = { name: file.name, pages: [], around: [{ file: file.name, place: 'fileName', text: file.name.split(' › ').at(-1), loose: true }], unread: [], pictures: [] };
  if (/\.(txt|csv|md|xml|html?|eml|json)$/i.test(file.name)) {
    let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(file.bytes); } catch { text = new TextDecoder('windows-1252').decode(file.bytes); }
    if (text.includes('\0')) out.unread.push({ t: 'type' }); else out.pages.push({ text, plain: true }); if (/\.(eml)$/i.test(file.name)) out.unread.push({ t: 'mail' });
  } else out.unread.push({ t: 'type' });
  return out;
}
const flatten = f => [f, ...(f.inner ?? []).flatMap(flatten)];

export { readPdf, readAny, compareLooks, flatten, MAX_PAGES };
