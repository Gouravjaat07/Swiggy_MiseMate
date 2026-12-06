import fs from 'node:fs';

const src = fs.readFileSync('src/app/foodImages.ts', 'utf8');
const rows = [...src.matchAll(/'(menu:[^']+|restaurant:[^']+)': \{ src: FILE_URL\['([^']+)'\]/g)];
const card = (m) => `<figure><img loading="lazy" src="../src/assets/images/${m[2]}"><figcaption>${m[1]}<br><span>${m[2]}</span></figcaption></figure>`;
const dishes = rows.filter((r) => r[1].startsWith('menu:'));
const rests = rows.filter((r) => r[1].startsWith('restaurant:'));
const html = `<!doctype html><html><head><meta charset="utf-8"><title>Food image contact sheet</title><style>body{font-family:system-ui;background:#111;color:#eee}h2{margin:24px 12px 8px}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;padding:12px}figure{margin:0;background:#222;border-radius:8px;overflow:hidden}img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}figcaption{padding:6px 8px;font-size:11px}span{color:#999}</style></head><body><h2>Dishes (${dishes.length})</h2><section>${dishes.map(card).join('')}</section><h2>Restaurants (${rests.length})</h2><section>${rests.map(card).join('')}</section></body></html>`;
fs.writeFileSync('docs/food-image-contact-sheet.html', html);
console.log(`entries: ${rows.length} (dishes ${dishes.length}, restaurants ${rests.length})`);
