// Builds release/RestSpur.html: one file, opens with a double click, cannot make network requests (connect-src 'none').
import fs from 'node:fs';
const b64 = f => fs.readFileSync(f).toString('base64'), read = f => fs.readFileSync(f, 'utf8').replace(/^import .*\r?\n/gm, '').replace(/^export .*\r?\n?/gm, '');
let js = "const bytes = id => Uint8Array.from(atob(document.getElementById(id).textContent), c => c.charCodeAt(0)), blobUrl = id => URL.createObjectURL(new Blob([bytes(id)], { type: 'text/javascript' }));\n" + ['core.js', 'read.js', 'app.js'].map(read).join('\n');
const sub = (a, b) => { if (js.split(a).length !== 2) throw Error('not found: ' + a); js = js.replace(a, () => b); };
sub("await import('./vendor/pdf.min.mjs')", "await import(blobUrl('pdf-main'))");
sub("new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href", "blobUrl('pdf-worker')");
sub("new Uint8Array(await (await fetch(`beispiel/${f}.pdf`)).arrayBuffer())", "bytes('demo-' + f)");
new Function(js.replace(/\basync /g, '').replace(/\bawait /g, '').replace(/\bimport\(/g, '(')); // stops on names used twice
let h = fs.readFileSync('index.html', 'utf8'); const put = (a, b) => { if (h.split(a).length !== 2) throw Error('not found: ' + a); h = h.replace(a, () => b); };
put('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'">`);
put('<link rel="stylesheet" href="style.css">', `<style>${fs.readFileSync('style.css', 'utf8')}</style>`);
const data = [['pdf-main', 'vendor/pdf.min.mjs'], ['pdf-worker', 'vendor/pdf.worker.min.mjs'], ...['original', 'release', 'anlage'].map(f => ['demo-' + f, `beispiel/${f}.pdf`])].map(([id, f]) => `<script type="text/plain" id="${id}">${b64(f)}</script>`).join('\n');
put('<script type="module" src="app.js"></script>', `<!-- contains pdf.js (Mozilla, Apache License 2.0), one change: visible soft hyphens are kept -->\n${data}\n<script type="module">\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`);
fs.mkdirSync('release', { recursive: true }); fs.writeFileSync('release/RestSpur.html', h); console.log(h.length);
