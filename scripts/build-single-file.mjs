// Folds the static export of the single-route app into one self-contained HTML file.
// Usage: node scripts/build-single-file.mjs out dist/diagone.html
import fs from 'node:fs';
import path from 'node:path';
const [outDir, dest] = process.argv.slice(2);
let html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
const read = (href) => fs.readFileSync(path.join(outDir, href.split('?')[0].replace(/^\//, '')), 'utf8');
const esc = (js) => js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

html = html.replace(/<link rel="stylesheet" href="(\/_next\/[^"]+)"[^>]*\/>/g, (_, href) => `<style>${read(href).replace(/<\/style/gi, '<\\/style')}</style>`);
html = html.replace(/<link rel="preload" as="script"[^>]*\/>/g, '');

html = html.replace(/<script src="(\/_next\/[^"]+)" noModule=""><\/script>/g, '');
html = html.replace(/<script src="(\/_next\/[^"]+)"[^>]*><\/script>/g, (_, src) => `<script>${esc(read(src))}</script>`);
const search = '<meta name="claude:search" content="Diagone clinical operations mockup: a vestibular diagnostics platform with clinic, referring doctor, technician and operations workspaces. Switch roles from the top bar and click through ordering, insurance checks, booking, testing with e-signatures, diagnosis and report delivery. Clean light clinical dashboard with teal accents."/>';
html = html.replace(/(<title>[^<]*<\/title>)/, `$1${search}`);
if (/\/_next\//.test(html.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/data-href="[^"]*"/g, ''))) console.warn('WARNING: remaining /_next references outside inline scripts');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, html);
console.log('wrote', dest, (html.length / 1024).toFixed(0) + ' KB');
