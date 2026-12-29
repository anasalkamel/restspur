// node test/unit.mjs : the engine on invented texts, no PDF involved.
import { words, dates, keep, removed, find, search, together, covered, own, garbled, states } from '../core.js';
let ok = 0, bad = 0; const t = (n, a, e = true) => { const x = JSON.stringify(a), y = JSON.stringify(e); x === y ? ok++ : (bad++, console.log('FAIL', n, x, 'expected', y)); };
let z = 5; const rnd = n => { z = z + 0x6D2B79F5 | 0; let q = Math.imul(z ^ z >>> 15, 1 | z); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) % n; };
const P = (...a) => a.map(text => ({ text })), R = (o, r) => removed(P(...[].concat(o)), P(...[].concat(r)));
const strong = r => r.terms.filter(x => x.strong).map(x => x.show), W = (o, r, text, loose) => R(o, r).terms.filter(x => x.strong).flatMap(x => find(x, text, loose).map(h => text.slice(h.from, h.to) + ':' + h.how));

// Codex's ten cases (reply 333): the name was removed from the main page and stands somewhere else
const o = 'Der Antrag von Mira Testfeld wurde geprüft.', r = 'Der Antrag von ████ wurde geprüft.';
const name = (n, text, loose) => W(`Der Antrag von ${n} wurde geprüft.`, r, text, loose);
t('1 line break', name('Mira Testfeld', 'Mira Test-\nfeld'), ['Mira:same', 'Test-\nfeld:same']);
t('2 genitive', name('Mira Testfeld', 'Testfelds Antrag'), ['Testfelds:form']);
t('3 initial', name('Mira Testfeld', 'M. Testfeld', true), ['Testfeld:same']);
t('4 soft hyphen', name('Tessa Fiktiv', 'Tessa Fik\u00adtiv'), ['Tessa:same', 'Fik\u00adtiv:same']);
t('5 ligature', name('Finn Test', '\ufb01nn Test', true), ['\ufb01nn:same', 'Test:same']);
t('6 decomposed file name', name('Jörg Prüf', 'Jo\u0308rg_Pru\u0308f.pdf', true), ['Jo\u0308rg:same', 'Pru\u0308f:same']);
t('7 reverse order, capitals', name('Mira Testfeld', 'TESTFELD, Mira'), ['Mira:same', 'TESTFELD:same']);
t('9 zero width', name('Mira Testfeld', 'Mira\u200b Testfeld'), ['Mira\u200b:same', 'Testfeld:same']);
t('control: a month is not a name', strong(R('Bericht Mai 2026 von Mira Testfeld', 'Bericht von')), ['Mira', 'Testfeld']);

// other spellings
const S = l => l.map(text => ({ file: 'f', place: 'page', n: 1, text }));
t('umlaut written out', name('Jörg Müller', 'joerg.mueller@example.org'), ['joerg:form', 'mueller:form']);
t('umlaut dropped', name('Jörg Müller', 'Muller_Vertrag.pdf', true), ['Muller:form']);
t('sharp s', name('Ina Weiß', 'WEISS'), ['WEISS:form']);
t('letters with spaces', name('Mira Testfeld', 'gez. T e s t f e l d'), ['T e s t f e l d:same']);
t('inside a file name', name('Mira Testfeld', 'BriefTestfeld2.pdf', true), ['BriefTestfeld:part']);
t('compound', name('Mira Testfeld', 'der Testfeldhof'), ['Testfeldhof:part']);
t('small letters are only a possible hit', name('Ina Klein', 'ein klein wenig'), ['klein:form']);
t('not inside other words', name('Ina Lang', 'Die Verlangsamung dauerte lange.'), []);
t('double name', name('Eva Meier-Schulze', 'Frau Schulze rief an'), ['Schulze:same']);
t('short names stay out of words', name('Bo Li', 'Lieferung und Libelle'), []);

t('hyphen stored as a soft one', [['Petra Groß\u00adMuster', 'Frau Groß-Muster'], ['Petra Groß-Muster', 'Frau Groß\u00adMuster']].map(([n, x]) => together(search(R(`Der Antrag von ${n} wurde geprüft.`, r).terms, S([x])), S([x])).reduce((k, q) => k + q.hits.length, 0)), [1, 1]);
t('a name twice in a row is two places, its parts are one', together(search(R(o, r).terms, S(['Mira Testfeld\nMira Testfeld, TESTFELD, Mira'])), S(['Mira Testfeld\nMira Testfeld, TESTFELD, Mira'])).map(x => x.hits.map(h => h.around[1])), [[], ['Mira Testfeld', 'Mira Testfeld', 'TESTFELD, Mira']]);

// numbers and dates
const N = (x, text, loose) => W(`Rückfragen: ${x} bitte.`, 'Rückfragen: bitte.', text, loose);
t('phone in another spelling', [N('0541 / 12 34 56-7', 'Tel. 05411234567'), N('0541 1234567', '+49 (0)541 1234567'), N('+49 541 1234567', '0541-1234567')].map(x => x.length > 0), [true, true, true]);
t('a whole number is reported once', search(R('Ruf 0541 1234567 an', 'Ruf an').terms, [{ text: '+49 (0)541 1234567' }, { text: 'nur 1234567' }]).map(x => x.hits.length), [1, 1]);
t('other phone', N('0541 1234567', '0541 1234568'), []);
t('IBAN groups', N('DE02 1203 0000 0000 2020 51', 'Konto DE02120300000000202051').some(x => x.includes('02120300000000202051')));
t('birthday in words', N('12.03.1984', 'geboren am 12. März 1984'), ['12. März 1984:same']);
t('birthday in a file name', N('12.03.1984', 'akte_1984-03-12.pdf', true), ['1984-03-12:same']);
t('another day', N('12.03.1984', '13.03.1984'), []);
t('dates', [dates('1. Mai 2026'), dates('May 1, 2026'), dates('1/5/26'), dates('99.99.2026')].map(d => d.map(x => x.key).join()), ['2026-05-01', '2026-05-01', '2026-05-01', '']);
t('customer number', N('4711987', 'Nr. 4711987'), ['4711987:same']);

// what counts as removed
t('passage', R(o, r).passages.map(p => p.text), ['Mira Testfeld']);
t('nothing removed', R(o, o).passages.length, 0);
t('moved words are not removed', R('Mira Testfeld wohnt hier. Ende.', 'wohnt hier. Ende. Mira Testfeld').passages.length, 0);
t('page borders do not matter', R(['eins zwei Mira', 'drei vier'], ['eins', 'zwei drei vier']).passages.map(p => p.text), ['Mira']);
t('one of two places', [R('Mira kam. Dann ging Mira.', 'kam. Dann ging Mira.').passages.length, strong(R('Mira kam. Dann ging Mira.', 'kam. Dann ging Mira.'))], [1, ['Mira']]);
t('ordinary word in a long passage is only possible', R('Wir lehnen den alten Antrag heute leider wegen der Kosten ab. Der Antrag bleibt.', 'Der Antrag bleibt.').terms.filter(x => x.show === 'Antrag').map(x => x.strong), [false]);
t('name after a title in a long passage', strong(R('Wir haben gestern lange mit Frau Testfeld über den Fall gesprochen. Ende.', 'Ende.')), ['Testfeld']);
t('mail address', strong(R('Mail: mira.testfeld@example.org Ende', 'Mail: Ende')), ['mira', 'testfeld']);
t('covered words count as removed', removed([{ text: o }], [{ text: o, hidden: (a, b) => a >= 15 && b <= 28 }]).passages.map(p => p.text), ['Mira Testfeld']);
t('covered text', [covered([{ text: o, hidden: (a, b) => a >= 15 && b <= 28 }]), covered([{ text: o, hidden: (a, b) => a >= 15 && b <= 28 }], new Map([['mira', 1], ['testfeld', 1]]))], [[{ page: 0, text: 'Mira Testfeld' }], []]);
t('own words', own('Mira Testfeld\n0541 1234567; 12.03.1984').map(x => x.kind + x.key), ['wordmira', 'wordtestfeld', 'number05411234567', 'date1984-03-12']);
t('garbled', [garbled('\uE001\uE002\uE003 \uE004'.repeat(9)), garbled(o)], [true, false]);
const enc = s => new TextEncoder().encode(s);
t('earlier states', [states(enc('%PDF a %%EOF b %%EOF')), states(enc('%PDF a %%EOF')), states(enc('%PDF /Linearized 1 a %%EOF b %%EOF')).length], [[12], [], 0]);
t('search keeps the place', search(R(o, r).terms, [{ file: 'x.pdf', place: 'page', n: 2, text: 'An Mira Testfeld persönlich' }]).map(x => [x.show, x.hits[0].n, x.hits[0].around]), [['Mira', 2, ['An ', 'Mira', ' Testfeld persönlich']], ['Testfeld', 2, ['An Mira ', 'Testfeld', ' persönlich']]]);

// lining up: against a slow table, and big inputs
const lcs = (a, b) => { const T = Array.from({ length: a.length + 1 }, () => new Int32Array(b.length + 1)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]); return T[0][0]; };
let wrong = 0, invalid = 0; for (let n = 0; n < 2000; n++) {
  const a = Array.from({ length: rnd(14) }, () => 'w' + rnd(4)), b = a.filter(() => rnd(4)); if (rnd(2)) b.splice(rnd(b.length + 1), 0, 'x'); // no single words needed: small alphabet
  const k = keep(a, b), s = a.filter((_, i) => k[i]); let j = 0; for (const w of b) if (w === s[j]) j++; if (j < s.length) invalid++; if (s.length < lcs(a, b)) wrong++;
}
t('2000 small lists: kept words really are there in that order', invalid, 0); console.log('shorter than the best line-up:', wrong, 'of 2000');
// 1500 invented letters: some places of a name are taken out, the others must all be found
const base = 'der bescheid wurde am montag an die stelle im amt geschickt und dort bearbeitet weil eine frist lief'.split(' '), names = ['Mira', 'Testfeld', 'Jonas', 'Beispielmann', 'Aylin', 'Muster'];
let missed = 0, places = 0; for (let n = 0; n < 1500; n++) {
  const who = names[rnd(6)], list = Array.from({ length: 30 + rnd(60) }, () => rnd(12) ? base[rnd(base.length)] : who), at = list.flatMap((w, i) => w === who ? [i] : []); if (at.length < 2) continue;
  const cut = new Set(at.filter(() => rnd(2))); if (!cut.size) cut.add(at[0]); const left = at.length - cut.size, text = list.filter((_, i) => !cut.has(i)).join(' ');
  const res = R(list.join(' '), text), term = res.terms.find(x => x.show === who), got = term ? find(term, text).length : -1; places += left;
  if (got !== left || res.passages.length !== cut.size) { const runs = [...cut].filter(i => !cut.has(i - 1)).length; if (got !== left || res.passages.length < 1 || res.passages.length > at.length || (runs === 0)) missed++; }
}
t(`1500 letters, ${places} remaining places`, missed, 0);
const big = Array.from({ length: 120000 }, (_, i) => i % 97 ? base[rnd(base.length)] : 'Nr' + String.fromCharCode(65 + i % 26) + (i % 31)), t0 = Date.now(), small = big.filter((_, i) => i % 500); const rr = R(big.join(' '), small.join(' '));
console.log('120000 words, 240 removed:', Date.now() - t0, 'ms, passages', rr.passages.length); t('big input in time', Date.now() - t0 < 15000);
console.log(ok, 'ok', bad, 'failed'); process.exit(bad ? 1 : 0);
