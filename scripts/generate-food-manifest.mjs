import fs from 'node:fs';

// Explicit seedKey -> image file map. Generated once; the emitted
// src/app/foodImages.ts is the checked-in artifact.
const dishes = [
  // [seedKey suffix, file base name]  (menu:v2: prefix unless menu:)
  ['v2:mm-rajma-chawal', 'mm-rajma-chawal'],
  ['v2:mm-dal-tadka', 'dal-rice-bowl'],
  ['v2:mm-chole-rice', 'mm-chole-rice'],
  ['v2:mm-paneer-butter', 'mm-paneer-butter'],
  ['v2:mm-kadai-paneer', 'mm-kadai-paneer'],
  ['v2:mm-veg-khichdi', 'mm-veg-khichdi'],
  ['v2:mm-shahi-paneer', 'mm-shahi-paneer'],
  ['v2:ct-masala-dosa', 'masala-dosa'],
  ['v2:ct-idli-sambar', 'idli-sambar'],
  ['v2:ct-medu-vada', 'ct-medu-vada'],
  ['v2:ct-rava-dosa', 'ct-rava-dosa'],
  ['v2:ct-lemon-rice', 'ct-lemon-rice'],
  ['v2:ct-curd-rice', 'ct-curd-rice'],
  ['v2:ct-dosa-combo', 'ct-dosa-combo'],
  ['v2:nr-dal-makhani', 'nr-dal-makhani'],
  ['v2:nr-chole-kulche', 'nr-chole-kulche'],
  ['v2:nr-punjabi-chole', 'nr-punjabi-chole'],
  ['v2:nr-aloo-paratha', 'nr-aloo-paratha'],
  ['v2:nr-paneer-paratha', 'nr-paneer-paratha'],
  ['v2:nr-puri-bhaji', 'nr-puri-bhaji'],
  ['v2:nr-paneer-combo', 'nr-paneer-combo'],
  ['v2:hb-protein-bowl', 'hb-protein-bowl'],
  ['v2:hb-chickpea-salad', 'hb-chickpea-salad'],
  ['v2:hb-sprouts-chaat', 'hb-sprouts-chaat'],
  ['v2:hb-paneer-rice-bowl', 'hb-paneer-rice-bowl'],
  ['v2:hb-veggie-bowl', 'hb-veggie-bowl'],
  ['v2:hb-besan-chilla', 'hb-besan-chilla'],
  ['v2:hb-oats-upma', 'hb-oats-upma'],
  ['v2:bc-poha', 'bc-poha'],
  ['v2:bc-upma', 'bc-upma'],
  ['v2:bc-veg-sandwich', 'bc-veg-sandwich'],
  ['v2:bc-paneer-sandwich', 'bc-paneer-sandwich'],
  ['v2:bc-veg-puff', 'bc-veg-puff'],
  ['v2:bc-garlic-bread', 'bc-garlic-bread'],
  ['v2:bc-masala-chaas', 'bc-masala-chaas'],
  ['v2:br-veg-biryani', 'veg-biryani'],
  ['v2:br-paneer-biryani', 'br-paneer-biryani'],
  ['v2:br-jeera-rice', 'dal-rice-bowl'],
  ['v2:br-veg-pulao', 'br-veg-pulao'],
  ['v2:br-rajma-bowl', 'mm-rajma-chawal'],
  ['v2:br-egg-biryani', 'br-egg-biryani'],
  ['v2:br-schezwan-rice', 'br-schezwan-rice'],
  ['v2:ss-samosa', 'ss-samosa'],
  ['v2:ss-kachori', 'ss-kachori'],
  ['v2:ss-dhokla', 'ss-dhokla'],
  ['v2:ss-veg-momos', 'ss-veg-momos'],
  ['v2:ss-hakka-noodles', 'ss-hakka-noodles'],
  ['v2:ss-chilli-paneer', 'ss-chilli-paneer'],
  ['v2:ss-paneer-roll', 'ss-paneer-roll'],
  ['v2:ss-chana-wrap', 'chana-wrap'],
  ['v2:st-gulab-jamun', 'st-gulab-jamun'],
  ['v2:st-rasmalai', 'st-rasmalai'],
  ['v2:st-kheer', 'st-kheer'],
  ['v2:st-brownie', 'st-brownie'],
  ['v2:st-mango-lassi', 'st-mango-lassi'],
  ['v2:st-cold-coffee', 'st-cold-coffee'],
  ['v2:st-fruit-custard', 'st-fruit-custard'],
  ['v2:dt-mini-thali', 'dt-mini-thali'],
  ['v2:dt-punjabi-thali', 'dt-punjabi-thali'],
  ['v2:dt-south-thali', 'dt-south-thali'],
  ['v2:dt-rajma-combo', 'mm-rajma-chawal'],
  ['v2:dt-tiffin-combo', 'phulka-thali'],
  ['v2:dt-gajar-halwa', 'dt-gajar-halwa'],
  ['v2:dt-veg-frankie', 'dt-veg-frankie'],
  ['v2:sh-plain-dosa', 'sh-plain-dosa'],
  ['v2:sh-uttapam', 'sh-uttapam'],
  ['v2:sh-pongal', 'sh-pongal'],
  ['v2:sh-filter-coffee', 'sh-filter-coffee'],
  ['v2:sh-aloo-tikki', 'sh-aloo-tikki'],
  ['v2:sh-french-fries', 'sh-french-fries'],
  ['v2:sh-spring-rolls', 'sh-spring-rolls'],
  ['item-dal-rice', 'dal-rice-bowl'],
  ['item-rajma-mini', 'mm-rajma-chawal'],
  ['item-khichdi-curd', 'item-khichdi-curd'],
  ['item-phulka-sabzi', 'phulka-thali'],
  ['item-masala-dosa', 'masala-dosa'],
  ['item-idli-sambar', 'idli-sambar'],
  ['item-curd-rice', 'ct-curd-rice'],
  ['item-veg-pulao-raita', 'br-veg-pulao'],
  ['item-aloo-paratha-curd', 'nr-aloo-paratha'],
  ['item-paneer-bowl', 'item-paneer-bowl'],
  ['item-chickpea-wrap', 'chana-wrap'],
  ['item-veg-biryani', 'veg-biryani'],
  ['item-poha-fruit', 'item-poha-fruit'],
  ['item-grilled-sandwich', 'item-grilled-sandwich'],
  ['item-chilli-noodles', 'item-chilli-noodles'],
  ['item-egg-bhurji-roti', 'item-egg-bhurji-roti'],
  ['item-chicken-bowl', 'item-chicken-bowl'],
  ['item-peanut-chutney-special', 'sh-uttapam'],
  ['item-premium-thali', 'dt-punjabi-thali'],
];
const restaurants = [
  'misemate-kitchen', 'campus-tiffin', 'north-rasoi', 'healthy-bowl',
  'breakfast-club', 'biryani-corner', 'snack-station', 'sweet-studio',
  'desi-thali', 'south-tiffin-house',
  'rest-roti-ghar', 'rest-bowl-co', 'rest-south-tiffin', 'rest-dosa-corner',
  'rest-biryani-house', 'rest-wraps', 'rest-sandwich-lab', 'rest-chinese-wok',
];

const files = new Set();
for (const [, f] of dishes) files.add(`dishes/${f}.jpg`);
for (const r of restaurants) files.add(r.startsWith('rest-') ? `restaurants/${r}.jpg` : `restaurants/${r}.jpg`);
// Verify every referenced file exists on disk.
const missing = [...files].filter((f) => !fs.existsSync(`src/assets/images/${f}`));
if (missing.length > 0) {
  console.error('MISSING FILES:', missing.join(', '));
  process.exit(1);
}

const urlOf = (f) => `new URL('../assets/images/${f}', import.meta.url).href`;
let out = `// Central food image registry. Stable seedKeys map to bundled local photos.
// Generated from scripts/generate-food-manifest.mjs — edit that script, not this file.
// Each URL is a static literal so Vite emits the asset at build time and the
// same module also loads unmodified under node for unit tests.
export interface FoodImageEntry {
  src: string;
  alt: string;
}

`;
const seen = new Set();
for (const f of [...files].sort()) {
  const varName = 'U_' + f.replace(/[^a-zA-Z0-9]/g, '_');
  seen.add(varName);
  out += `const ${varName} = ${urlOf(f)};\n`;
}
out += `\nconst FILE_URL: Record<string, string> = {\n`;
for (const f of [...files].sort()) {
  const varName = 'U_' + f.replace(/[^a-zA-Z0-9]/g, '_');
  out += `  '${f}': ${varName},\n`;
}
out += `};\n\nexport const DISH_IMAGE_BY_SEED_KEY: Record<string, FoodImageEntry> = {\n`;
for (const [suffix, f] of dishes) {
  const key = suffix.startsWith('item-') ? `menu:${suffix}` : `menu:${suffix}`;
  out += `  '${key}': { src: FILE_URL['dishes/${f}.jpg'], alt: '' },\n`;
}
out += `};\n\nexport const RESTAURANT_IMAGE_BY_SEED_KEY: Record<string, FoodImageEntry> = {\n`;
for (const r of restaurants) {
  const key = r.startsWith('rest-') ? `restaurant:${r}` : `restaurant:v2:${r}`;
  out += `  '${key}': { src: FILE_URL['restaurants/${r}.jpg'], alt: '' },\n`;
}
out += `};\n
export function dishImageFor(seedKey?: string | null): FoodImageEntry | null {
  if (!seedKey) return null;
  return DISH_IMAGE_BY_SEED_KEY[seedKey] || null;
}

export function restaurantImageFor(seedKey?: string | null): FoodImageEntry | null {
  if (!seedKey) return null;
  return RESTAURANT_IMAGE_BY_SEED_KEY[seedKey] || null;
}

export function allManifestFiles(): string[] {
  return Object.keys(FILE_URL);
}
`;
fs.writeFileSync('src/app/foodImages.ts', out, 'utf8');
console.log('wrote manifest:', dishes.length, 'dishes,', restaurants.length, 'restaurants,', files.size, 'files');
