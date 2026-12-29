// RestSpur engine: what was removed from the original, and where is it still in the files that go out?
// Works on page texts. A page is {text, hidden(from, to)}; hidden = nothing of these letters can be seen on the page.

const INVISIBLE = /[\u00AD\u200B-\u200F\u2060\uFEFF]/g;
const neat = s => s.replace(INVISIBLE, '').normalize('NFKC');
const low = s => neat(s).toLowerCase();
const fold = s => low(s).replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '');
const bare = s => low(s).replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, ''); // Müller = Muller
const letters = s => /\p{L}/u.test(s), capital = s => /^\p{Lu}/u.test(neat(s));
const WORD = /[\p{L}\p{M}\u00AD\u200B-\u200F\u2060\uFEFF]+|\p{N}+/gu;

// Words that say nothing about a person even when they were blackened together with a name.
const COMMON = new Set(('herr herrn herren frau frauen familie fam dr prof dipl ing med jur mr mrs ms miss sir madam '
  + 'der die das den dem des ein eine einer eines einem einen und oder aber auch als am an auf aus bei bis da dass durch er es für gegen hat haben ich ihr ihre ihren ihrem ihrer im in ist kann mit nach nicht noch nur ob sehr sich sie sind so über um uns unser unsere vom von vor war was wenn wer wie wir wird wurde zu zum zur '
  + 'the a an and or of to in on at by for from with is are was were be been has have had he she it they we you his her its their our your this that these those not no as if than then '
  + 'januar februar märz april mai juni juli august september oktober november dezember january february march may june july october december jan feb apr jun jul aug sep sept okt oct nov dez dec '
  + 'montag dienstag mittwoch donnerstag freitag samstag sonnabend sonntag monday tuesday wednesday thursday friday saturday sunday '
  + 'tel telefon phone mobil mobile fax mail email web www http https com org net str straße strasse platz weg street road seite page nr no az datum date name vorname nachname adresse address anschrift geboren geb born uhr euro eur gmbh ag kg ohg gbr ev inc ltd pdf').split(' '));
const TITLE = /^(herrn?|frau|familie|fam|dr|prof|mr|mrs|ms|miss)$/;
const MONTH = { januar: 1, january: 1, jan: 1, februar: 2, february: 2, feb: 2, märz: 3, march: 3, mar: 3, april: 4, apr: 4, mai: 5, may: 5, juni: 6, june: 6, jun: 6, juli: 7, july: 7, jul: 7, august: 8, aug: 8, september: 9, sept: 9, sep: 9, oktober: 10, october: 10, okt: 10, oct: 10, november: 11, nov: 11, dezember: 12, december: 12, dez: 12, dec: 12 };

// Words and groups of digits with their place. A word divided at the end of a line and a word written with spaces become one.
function words(text) {
  const raw = [...text.matchAll(WORD)].map(m => ({ s: m[0], from: m.index, to: m.index + m[0].length })).filter(w => neat(w.s)), out = [];
  for (let i = 0; i < raw.length; i++) {
    let w = raw[i];
    for (;;) { // Test-\nfeld; the second half starts with a small letter
      const n = raw[i + 1]; if (!n || !letters(w.s) || !/^\p{Ll}/u.test(neat(n.s)) || /^(und|oder|bzw|and|or)$/.test(low(n.s))) break;
      if (!/^[-\u2010\u2011\u00AD]?[ \t]*[\r\n]\s*$/.test(text.slice(w.to, n.from)) || !/[-\u2010\u2011\u00AD]\s*$/.test(text.slice(w.from, n.from))) break;
      w = { s: w.s + n.s, from: w.from, to: n.to }; i++;
    }
    if (neat(w.s).length === 1 && letters(w.s)) { // T e s t f e l d
      let j = i; while (raw[j + 1] && neat(raw[j + 1].s).length === 1 && letters(raw[j + 1].s) && /^[ \u00A0]$/.test(text.slice(raw[j].to, raw[j + 1].from))) j++;
      if (j - i >= 3) { w = { s: raw.slice(i, j + 1).map(x => x.s).join(''), from: raw[i].from, to: raw[j].to }; i = j; }
    }
    out.push({ ...w, key: low(w.s) });
  }
  return out;
}

// Dates in the usual spellings, as 1984-03-12.
function dates(text) {
  const out = [], put = (m, y, mo, d) => { y = +y; mo = +mo; d = +d; if (m[0] && y < 100) y += y > 40 ? 1900 : 2000; if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) out.push({ key: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, from: m.index, to: m.index + m[0].length }); };
  for (const m of text.matchAll(/(?<![\d.])(\d{1,2})[./] ?(\d{1,2})[./] ?(\d{4}|\d{2})(?!\d)/g)) put(m, m[3], m[2], m[1]);
  for (const m of text.matchAll(/(?<!\d)(\d{4})[-_.](\d{2})[-_.](\d{2})(?!\d)/g)) put(m, m[1], m[2], m[3]);
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})(?:\.|st|nd|rd|th)?\s+(?:of\s+)?(\p{L}{3,9})\.?,?\s+(\d{4})(?!\d)/gu)) if (MONTH[low(m[2])]) put(m, m[3], MONTH[low(m[2])], m[1]);
  for (const m of text.matchAll(/(\p{L}{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})(?!\d)/gu)) if (MONTH[low(m[1])]) put(m, m[3], MONTH[low(m[1])], m[2]);
  return out;
}
const GAP = /^[ \u00A0\t]?[-\u2010-\u2015/.()+ \u00A0]{0,2}[ \u00A0\t]?$/; // between the groups of one long number
const tel = d => d.replace(/^00(?=[1-9])/, '').replace(/^49(?=\d{8,})/, '0').replace(/^00/, '0');

// ---- What is missing? Two word lists are lined up; words that only moved do not count as removed.
function myers(a, b, cap) { // pairs of equal places, or null when the lists differ too much
  const n = a.length, m = b.length, max = Math.min(n + m, cap), V = new Map([[1, 0]]), trace = [];
  for (let d = 0; d <= max; d++) {
    trace.push(new Map(V));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && (V.get(k - 1) ?? -1) < (V.get(k + 1) ?? -1)) ? V.get(k + 1) ?? 0 : (V.get(k - 1) ?? 0) + 1, y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      V.set(k, x);
      if (x >= n && y >= m) {
        const pairs = []; let X = n, Y = m;
        for (let e = d; e >= 0; e--) {
          const T = trace[e], q = X - Y, p = e === 0 ? 0 : q === -e || (q !== e && (T.get(q - 1) ?? -1) < (T.get(q + 1) ?? -1)) ? q + 1 : q - 1, px = e === 0 ? 0 : T.get(p), py = px - p;
          while (X > px && Y > py && X > 0 && Y > 0 && a[X - 1] === b[Y - 1]) pairs.push([--X, --Y]);
          X = px; Y = py;
        }
        return pairs.reverse();
      }
    }
  }
  return null;
}
function keep(a, b, deep = 0) { // a Uint8Array: 1 = this word of a is still there in b, at the matching place
  const kept = new Uint8Array(a.length); let s = 0, ea = a.length, eb = b.length;
  while (s < ea && s < eb && a[s] === b[s]) kept[s++] = 1;
  while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { kept[--ea] = 1; eb--; }
  if (s === ea || s === eb) return kept;
  const A = a.slice(s, ea), B = b.slice(s, eb), count = l => { const c = new Map(); l.forEach((w, i) => c.set(w, c.has(w) ? -1 : i)); return c; }, ca = count(A), cb = count(B);
  const both = []; for (const [w, i] of ca) if (i >= 0 && (cb.get(w) ?? -1) >= 0) both.push([i, cb.get(w)]); both.sort((x, y) => x[0] - y[0]);
  const ends = [], back = new Array(both.length).fill(-1); // longest run of single words in the same order
  both.forEach(([, j], i) => { let lo = 0, hi = ends.length; while (lo < hi) { const mid = lo + hi >> 1; if (both[ends[mid]][1] < j) lo = mid + 1; else hi = mid; } if (lo) back[i] = ends[lo - 1]; ends[lo] = i; });
  const run = []; for (let i = ends.length ? ends.at(-1) : -1; i >= 0; i = back[i]) run.push(both[i]); run.reverse();
  if (!run.length || deep > 40) { const p = myers(A, B, 1500); if (p) for (const [i] of p) kept[s + i] = 1; return kept; }
  let i0 = 0, j0 = 0;
  for (const [i, j] of [...run, [A.length, B.length]]) { keep(A.slice(i0, i), B.slice(j0, j), deep + 1).forEach((v, t) => { if (v) kept[s + i0 + t] = 1; }); if (i < A.length) kept[s + i] = 1; i0 = i + 1; j0 = j + 1; }
  return kept;
}
const tally = l => { const c = new Map(); for (const w of l) c.set(w, (c.get(w) ?? 0) + 1); return c; };

// original, release: lists of pages. Returns the passages that can no longer be seen, and the words and numbers in them.
function removed(original, release) {
  const list = pages => pages.flatMap((p, n) => words(p.text).map(w => ({ ...w, page: n, hidden: p.hidden?.(w.from, w.to) ?? false })));
  const A = list(original).filter(w => !w.hidden), B = list(release).filter(w => !w.hidden), a = A.map(w => w.key), b = B.map(w => w.key), kept = keep(a, b), ca = tally(a), cb = tally(b), passages = [];
  const gone = A.map((w, i) => !kept[i] && ca.get(w.key) > (cb.get(w.key) ?? 0));
  for (let i = 0; i < A.length; i++) {
    if (!gone[i]) continue; let j = i; while (gone[j + 1] && A[j + 1].page === A[i].page) j++;
    let end = A[j].to; const text = original[A[i].page].text, tail = /^[^\s\p{L}\p{N}]*/u.exec(text.slice(end))[0]; if (/[@]/.test(tail)) end += tail.length;
    passages.push({ page: A[i].page, from: A[i].from, to: end, text: text.slice(A[i].from, end), list: A.slice(i, j + 1) }); i = j;
  }
  return { passages, terms: terms(passages, ca, cb), words: A.length };
}

// Which of the removed words are worth looking for? strong: names and numbers. The rest: perhaps ordinary words.
function terms(passages, ca, cb) {
  const out = new Map(), put = (kind, key, show, strong, of) => { const id = kind + key, o = out.get(id); if (o) o.strong ||= strong; else out.set(id, { kind, key, show, strong, ...(of && { of }) }); };
  for (const p of passages) {
    const short = p.list.length <= 6, text = p.text, ds = dates(text), inDate = w => ds.some(d => w.from - p.from >= d.from && w.to - p.from <= d.to);
    for (const d of ds) put('date', d.key, text.slice(d.from, d.to), true);
    p.list.forEach((w, i) => {
      if (letters(w.s)) {
        const s = neat(w.s), n = ca.get(w.key), k = n - (cb.get(w.key) ?? 0); if (s.length < 3 || COMMON.has(w.key)) return;
        const near = q => q && letters(q.s) && capital(q.s) && neat(q.s).length > 1 && !COMMON.has(q.key), prev = p.list[i - 1], next = p.list[i + 1], gap = (x, y) => /^[ \u00A0\n,-]{1,2}$/.test(text.slice(x.to - p.from, y.from - p.from));
        const pair = (near(prev) && gap(prev, w)) || (near(next) && gap(w, next)), titled = prev && TITLE.test(prev.key), mail = /^[\w.+-]*@/.test(text.slice(w.to - p.from)); // the part before the @, not the provider
        put('word', w.key, s, (capital(s) && (titled || ((short || pair) && k / n >= 0.2))) || mail);
        for (const h of halves(w).slice(1)) put('word', h.key, neat(h.s), capital(s) && (titled || short || pair));
      } else if (!inDate(w) && !(i && !letters(p.list[i - 1].s) && GAP.test(text.slice(p.list[i - 1].to - p.from, w.from - p.from)))) { // first group of a number
        let j = i, d = neat(w.s); const groups = [d];
        while (p.list[j + 1] && !letters(p.list[j + 1].s) && !inDate(p.list[j + 1]) && GAP.test(text.slice(p.list[j].to - p.from, p.list[j + 1].from - p.from))) { j++; groups.push(neat(p.list[j].s)); }
        d = groups.join(''); if (d.length >= 5) put('number', tel(d), text.slice(w.from - p.from, p.list[j].to - p.from), true);
        if (groups.length > 1) for (const g of groups) if (g.length >= 5) put('number', tel(g), g, true, tel(d)); // one group alone, unless the whole number stands there
      }
    });
  }
  return [...out.values()];
}

// Where does a word or number still stand? how: same, form (Testfelds, Muller, lower case), part (inside another word)
function find(term, text, loose = false) { // loose: file names, addresses, properties, where capitals say nothing
  const hits = [];
  if (term.kind === 'date') return dates(text).filter(d => d.key === term.key).map(d => ({ from: d.from, to: d.to, how: 'same' }));
  const W = words(text);
  if (term.kind === 'number') {
    const N = W.filter(w => !letters(w.s));
    for (let i = 0; i < N.length; i++) {
      let d = '', from = text[N[i].from - 1] === '+' ? N[i].from - 1 : N[i].from;
      for (let j = i; j < N.length && j < i + 12; j++) { if (j > i && !GAP.test(text.slice(N[j - 1].to, N[j].from))) break; d += neat(N[j].s); if (d.length > term.key.length + 5) break; if (tel(d.replace(/^49\s*0/, '49')) === term.key) { hits.push({ from, to: N[j].to, how: 'same' }); i = j; break; } }
      if (hits.at(-1)?.from !== from && loose && neat(N[i].s).includes(term.key)) hits.push({ from: N[i].from, to: N[i].to, how: 'part' });
    }
    return hits;
  }
  const f = fold(term.show), b = bare(term.show);
  for (const w of W.flatMap(halves)) {
    if (!letters(w.s)) continue; const s = neat(w.s), F = fold(s), B = bare(s), free = loose || inAddress(text, w); let how = null;
    if (F === f || B === b || F === b || B === f) how = capital(s) || free || !capital(term.show) ? (w.key === term.key ? 'same' : 'form') : 'form';
    else if (f.length >= 4 && new RegExp(`^${f}(s|es|n|en|sche[nrsm]?)$`).test(F)) how = 'form';
    else if (f.length >= 5 && f.endsWith('s') && F === f.slice(0, -1)) how = 'form';
    else if (free ? f.length >= 4 && (F.includes(f) || B.includes(b)) : f.length >= 5 && capital(s) && (F.startsWith(f) || F.endsWith(f))) how = 'part';
    if (how) hits.push({ from: w.from, to: w.to, how });
  }
  return hits;
}
// Some files store a visible hyphen as a soft one: Groß-Muster is then one word. Both halves count as well.
const HALF = /[\p{L}\p{M}]\u00AD[\p{L}\p{M}]/u;
function halves(w) {
  if (!HALF.test(w.s)) return [w]; const out = [w]; let at = 0; for (const s of w.s.split('\u00AD')) { if (neat(s).length > 2 && capital(s)) out.push({ s, key: low(s), from: w.from + at, to: w.from + at + s.length }); at += s.length + 1; }
  return out.length > 2 ? out : [w];
}
const inAddress = (text, w) => { const l = /\S*$/.exec(text.slice(0, w.from))[0] + text.slice(w.from, w.to) + /^\S*/.exec(text.slice(w.to))[0]; return /@|:\/\/|www\./i.test(l); };
const around = (text, from, to, n = 34) => { const a = Math.max(0, from - n), b = Math.min(text.length, to + n), t = s => s.replace(INVISIBLE, '').replace(/\s+/g, ' '); return [(a ? '… ' : '') + t(text.slice(a, from)), t(text.slice(from, to)), t(text.slice(to, b)) + (b < text.length ? ' …' : '')]; };

// surfaces: {file, place, n, text, loose, hidden}. Every readable spot of the files that go out.
function search(list, surfaces) {
  const whole = (term, s) => term.of ? find({ kind: 'number', key: term.of }, s.text, s.loose) : [];
  return list.map(term => ({ ...term, hits: surfaces.flatMap((s, at) => find(term, s.text, s.loose).filter(h => !whole(term, s).some(w => w.from <= h.from && w.to >= h.to)).map(h => ({ ...h, at, file: s.file, place: s.place, n: s.n, name: s.name, hidden: !!s.hidden?.(h.from, h.to), around: around(s.text, h.from, h.to) }))) }));
}
// "Mira" next to "Testfeld" is one place, not two. It is listed under the longer word; Testfeld and Testfelds are listed once.
function together(list, surfaces) {
  const all = list.flatMap(t => t.hits.map(h => ({ t, h }))).sort((a, b) => a.h.at - b.h.at || a.h.from - b.h.from || (a.h.how === 'same' ? 0 : 1) - (b.h.how === 'same' ? 0 : 1)), out = []; // the exact word first
  for (const e of all) {
    const l = out.at(-1), near = l && l.h.at === e.h.at; if (near && e.h.from >= l.h.from && e.h.to <= l.h.to) continue;
    if (near && e.h.from < l.h.to) { l.h = { ...l.h, to: e.h.to, around: around(surfaces[e.h.at].text, l.h.from, e.h.to) }; continue; } // overlapping
    if (near && l.t.kind === 'word' && e.t.kind === 'word' && !l.names.has(e.t) && /^[\s,._\-\u00AD\u2010\u2011]{0,3}$/.test(surfaces[e.h.at].text.slice(l.h.to, e.h.from))) {
      const to = Math.max(l.h.to, e.h.to); l.names.add(e.t); l.h = { ...l.h, to, how: l.h.how === 'same' ? e.h.how : l.h.how, around: around(surfaces[e.h.at].text, l.h.from, to) }; if (e.t.show.length > l.last) { l.t = e.t; l.last = e.t.show.length; } continue;
    }
    out.push({ ...e, last: e.t.show.length, names: new Set([e.t]) });
  }
  return list.map(t => ({ ...t, hits: out.filter(o => o.t === t).map(o => o.h) }));
}
// Text that is in the file but cannot be seen on the page.
function covered(pages, known = new Map()) { // known: words that cannot be seen in the original either
  const left = new Map(known), out = [];
  pages.forEach((p, page) => {
    if (!p.hidden) return; let run = null; const close = () => { if (run) out.push({ page, text: p.text.slice(run.from, run.to).replace(/\s+/g, ' ') }); run = null; };
    for (const w of words(p.text)) {
      let h = p.hidden(w.from, w.to); if (h && left.get(w.key) > 0) { left.set(w.key, left.get(w.key) - 1); h = false; }
      if (h) run = { from: run?.from ?? w.from, to: w.to }; else close();
    }
    close();
  });
  return out;
}
// Words that a reader types in: every line is a name, number or date.
function own(text) {
  return text.split(/\r\n|\r|\n|;/).flatMap(l => { const t = l.trim(); if (!t) return []; const d = dates(t); if (d.length) return d.map(x => ({ kind: 'date', key: x.key, show: t.slice(x.from, x.to), strong: true })); const num = t.replace(/\D/g, ''); if (num.length >= 4 && !letters(t)) return [{ kind: 'number', key: tel(num), show: t, strong: true }]; return words(t).filter(w => letters(w.s) && neat(w.s).length > 1 && !COMMON.has(w.key)).map(w => ({ kind: 'word', key: w.key, show: neat(w.s), strong: true })); });
}
// Can the letters of a page be read at all? Some files store them under meaningless codes.
const garbled = text => { const t = text.replace(/\s/g, ''); return t.length > 20 && (t.match(/[\uFFFD\uE000-\uF8FF\u0000-\u001F]/g)?.length ?? 0) / t.length > 0.2; };
// Earlier states of a file that was saved by appending: the ends of all states but the last.
function states(bytes) {
  const mark = [37, 37, 69, 79, 70], ends = []; for (let i = 0; i + 4 < bytes.length; i++) if (bytes[i] === 37 && mark.every((c, k) => bytes[i + k] === c)) ends.push(i + 5);
  const head = String.fromCharCode(...bytes.subarray(0, 1200)); if (/\/Linearized/.test(head) && ends.length > 1) ends.shift(); // written in two parts for the web, not two states
  return ends.slice(0, -1);
}

export { neat, low, fold, words, dates, keep, removed, find, search, together, covered, own, garbled, states, around, COMMON };
