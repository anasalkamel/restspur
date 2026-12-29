# Makes the invented PDFs for the example and for test/browser.mjs. Usage: python test/make.py  (needs PyMuPDF)
import os, pymupdf as mu
here = os.path.dirname(os.path.abspath(__file__)); demo = os.path.join(here, '..', 'beispiel'); out = os.path.join(here, 'pdf')
os.makedirs(demo, exist_ok=True); os.makedirs(out, exist_ok=True)
P1 = ['Stadt Beispielstadt, Schulamt', '', 'Vermerk zur Beschwerde vom 3. November 2026', '', 'Frau Mira Testfeld, geboren am 12.03.1984, Musterweg 12, hat sich über', 'die Raumtemperatur in der Turnhalle beschwert. Sie ist telefonisch unter', '0541 / 12 34 56 erreichbar.', '', 'Die Heizung wurde am 5. November geprüft. Ein Defekt an der Pumpe wurde', 'festgestellt. Das Ersatzteil ist bestellt.']
P2 = ['Weiteres Vorgehen', '', 'Die Reparatur dauert voraussichtlich zwei Wochen. Bis dahin findet der', 'Unterricht in der kleinen Halle statt.', '', 'Testfelds Vorschlag, die Halle am Nachmittag zu sperren, wird geprüft.', 'Kosten: 1.250 Euro.']
P3 = ['Anlage 1: Gesprächsnotiz', '', 'Anruf am 4. November, Rückrufnummer 0541-123456.', 'Die Anruferin bittet um eine Antwort bis Ende des Monats.']
def write(doc, lines, size=12, rot=0):
    p = doc.new_page(width=595, height=842)
    for i, l in enumerate(lines): p.insert_text((70, 90 + i * 22), l, fontsize=size, fontname='helv')
    if rot: p.set_rotation(rot)
    return p
def base(): d = mu.open(); write(d, P1); write(d, P2); return d
def wipe(d, terms, pages=None):
    for i, p in enumerate(d):
        if pages is not None and i not in pages: continue
        hit = False
        for t in terms:
            for r in p.search_for(t): p.add_redact_annot(r, fill=False); hit = True
        if hit: p.apply_redactions()
def cut(lines, terms, only_box=()):  # the page written again without the removed words, black boxes in their place
    d = mu.open(); p = d.new_page(width=595, height=842)
    for i, l in enumerate(lines):
        x, y, rest = 70, 90 + i * 22, l
        while rest:
            k, t = min(((rest.find(t), t) for t in terms if t in rest), default=(len(rest), ''))
            if k: p.insert_text((x, y), rest[:k], fontsize=12, fontname='helv'); x += mu.get_text_length(rest[:k], 'helv', 12)
            if t:
                w = mu.get_text_length(t, 'helv', 12)
                if t in only_box: p.insert_text((x, y), t, fontsize=12, fontname='helv')
                p.draw_rect((x, y - 11, x + w, y + 3), color=None, fill=(0, 0, 0)); x += w
            rest = rest[k + len(t):]
    return d
def box(p, t, color=(0, 0, 0), **k):
    for r in p.search_for(t): p.draw_rect(r, color=None, fill=color, **k)
def save(d, name, folder=out, **k): d.save(os.path.join(folder, name + '.pdf'), garbage=3, deflate=True, **k)
WHO = ['Mira Testfeld', '12.03.1984', 'Musterweg 12', '0541 / 12 34 56']; ALL = WHO + ['Testfelds']

# example: name and birthday removed properly on page 1, the phone number only covered, page 2 and the properties forgotten
save(base(), 'original', demo)
d = cut(P1, WHO, WHO[3:]); write(d, P2); d.set_metadata({'title': 'Vermerk Beschwerde Testfeld', 'author': 'Schulamt'}); d.set_toc([[1, 'Vermerk', 1], [1, 'Weiteres Vorgehen', 2]]); save(d, 'release', demo)
d = mu.open(); write(d, P3); save(d, 'anlage', demo)

save(base(), 'original')
d = cut(P1, ALL); d.insert_pdf(cut(P2, ALL)); save(d, 'clean')
for n, c in (('black', (0, 0, 0)), ('white', (1, 1, 1))):
    d = base(); [box(p, t, c) for p in d for t in ALL]; save(d, n)
d = base(); [box(p, t, (1, 1, 0), fill_opacity=0.4, overlay=True) for p in d for t in ALL]; save(d, 'marker')  # a highlighter: everything stays visible
for n, dots in (('picturebox', bytes(24 * 24 * 3)), ('pattern', bytes((37 * (i // 3) ** 2 + 91 * (i // 3)) % 256 for i in range(24 * 24 * 3)))):  # a black picture and a speckled one
    d = base(); m = mu.Pixmap(mu.csRGB, 24, 24, dots, False); [p.insert_image(r, pixmap=m, keep_proportion=False) for p in d for t in ALL for r in p.search_for(t)]; save(d, n)
d = base()
for p in d:
    for t in ALL:
        for r in p.search_for(t): a = p.add_rect_annot(r); a.set_colors(stroke=(0, 0, 0), fill=(0, 0, 0)); a.update()
save(d, 'annotbox')
# saved by appending: the page before the redaction is still in the file
f = os.path.join(out, 'appended.pdf'); d = base(); d.save(f); d.close(); d = mu.open(f); wipe(d, ALL); d.saveIncr(); d.close()
# pages turned into pictures
d = base(); wipe(d, ALL); q = mu.open()
for p in d: n = q.new_page(width=595, height=842); n.insert_image(n.rect, pixmap=p.get_pixmap(dpi=100))
save(q, 'raster')
# scan with a text layer: the picture is black, the invisible text is not
d = base(); q = mu.open()
for p in d:
    n = q.new_page(width=595, height=842); m = mu.open(); m.insert_pdf(d, from_page=p.number, to_page=p.number); [box(m[0], t) for t in ALL]; n.insert_image(n.rect, pixmap=m[0].get_pixmap(dpi=120))
    for i, l in enumerate((P1, P2)[p.number]): n.insert_text((70, 90 + i * 22), l, fontsize=12, fontname='helv', render_mode=3)
save(q, 'ocr')
# everything around the page
d = base(); wipe(d, ALL); inner = mu.open(); write(inner, ['Liste', 'Mira Test-', 'feld, 12. März 1984'])
d.embfile_add('liste.pdf', inner.tobytes(), filename='liste.pdf'); d.embfile_add('foto', b'\x89PNG....', filename='foto.png')
d.set_toc([[1, 'M. Testfeld', 1]]); p = d[0]; a = p.add_text_annot((300, 300), 'Bitte Tessa fragen, Tel. 0541123456'); a.set_info(title='Testfeld'); a.update()
w = mu.Widget(); w.field_name = 'antragsteller'; w.field_type = mu.PDF_WIDGET_TYPE_TEXT; w.rect = mu.Rect(70, 600, 300, 620); w.field_value = 'TESTFELD, Mira'; p.add_widget(w)
p.insert_link({'kind': mu.LINK_URI, 'from': mu.Rect(70, 700, 200, 720), 'uri': 'https://example.org/akte?name=testfeld'}); d.set_metadata({'author': '\ufb01nn, Mira'}); d.set_xml_metadata('<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:description><rdf:Alt><rdf:li xml:lang="x-default">Vorgang Testfeld Heizung</rdf:li></rdf:Alt></dc:description></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>')
d[1].add_file_annot((400, 400), 'Notiz zu Frau Testfeld'.encode(), 'notiz.txt'); save(d, 'around')
d = base(); wipe(d, ALL); save(d, 'locked', encryption=mu.PDF_ENCRYPT_AES_256, user_pw='x', owner_pw='y')
for k in (90, 180, 270):
    d = mu.open(); write(d, P1, rot=k); write(d, P2, rot=k); save(d, f'turned{k}o'); [box(p, t) for p in d for t in ALL]; save(d, f'turned{k}')
# words in several pieces, text written upwards
def pieces(boxed):
    d = mu.open(); p = d.new_page(); x = 70
    for s in ('Mi', 'ra Test', 'feld'): p.insert_text((x, 100), s, fontsize=12, fontname='helv'); x += mu.get_text_length(s, 'helv', 12)
    p.insert_text((300, 500), 'Akte Jonas Beispielmann sofort', fontsize=12, fontname='helv', rotate=90)
    if boxed: [box(p, t) for t in ('Beispielmann',)]
    p.insert_text((70, 200), 'Ende des Vermerks'); return d
save(pieces(False), 'pieceso'); save(pieces(True), 'pieces')
# long file
d = mu.open(); [write(d, P2[:4] + [f'Absatz {i} mit Mira Testfeld und Zahl {i * 37}'] + P1[8:]) for i in range(80)]; save(d, 'longo'); wipe(d, ['Mira Testfeld'], set(range(80)) - {41}); save(d, 'long')
# embedded font from this computer, if there is one (not part of the published tests)
f = 'C:/Windows/Fonts/georgia.ttf'
if os.path.exists(f):
    d = mu.open()
    for L in (P1, P2):
        p = d.new_page(width=595, height=842); p.insert_font('F0', f)
        for i, l in enumerate(L): p.insert_text((70, 90 + i * 22), l, fontsize=11, fontname='F0')
    save(d, 'embeddedo'); [box(p, t) for p in d for t in ALL]; save(d, 'embedded')
open(os.path.join(out, 'note.txt'), 'w', encoding='utf8').write('Rückruf bei Frau Testfeld, geb. 12. März 1984')
print(sorted(os.listdir(out)), [(n, os.path.getsize(os.path.join(demo, n))) for n in os.listdir(demo)])
