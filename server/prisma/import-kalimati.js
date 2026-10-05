// Rebuild ml-service/datasets/{fruits,vegetables,others}.csv from a clone of
// https://github.com/ErKiran/kalimati, creating any missing crops (and the
// Kalimati market) in the DB so every row carries real crop/market IDs, and
// load the same prices into historical_crop_prices.
// Re-runnable: existing crops are matched by name+variety, never duplicated.
//
// Usage: node prisma/import-kalimati.js <path-to-kalimati-clone>
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const MARKET = { name: 'Kalimati Fruits and Vegetable Market', state: 'Bagmati', district: 'Kathmandu' };
const OUT_DIR = path.resolve(__dirname, '../../ml-service/datasets');
const HEADER = 'crop_id,market_id,price_date,min_price,max_price,modal_price,source';

// Same product under an old spelling (old name ends Sep 2025, new one starts right after).
const RENAMES = { Brocauli: 'Broccoli', Okara: 'Okra', Parseley: 'Parsley', 'Red Cabbbage': 'Red Cabbage', 'Brd Leaf Mustard': 'Broad Leaf Mustard' };

const FRUITS = /^(Amla|Apple|Avocado|Banana|Coconut|Dragon Fruit|Grapes|Guava|Jack Fruit|Kinnow|Kiwi|Lemon|Lime|Litchi|Mandarin|Mango|Mombin|Musk Melon|Orange|Papaya|Pear|Pineapple|Pomegranate|Sarifa|Strawberry|Sugarcane|Sweet Lime|Sweet Orange|Tamarind|Tree Tomato|Water Melon)\b/;
const OTHERS = /^(Fish|Tofu)\b/;

const UNITS = { KG: 'kg', DOZ: 'dozen', 'PER DOZEN': 'dozen', '1 PC': 'piece', 'PER PIECE': 'piece' };

// "Apple(Fuji)" -> Apple / Fuji; a few Kalimati names put the variety before the parens.
function parseProduct(raw) {
  const product = (RENAMES[raw] || raw).replace(/^Raddish/, 'Radish').replace(/^Cow pea/, 'Cowpea');
  let m = product.match(/^Cauli (\w+)(?:\((.+)\))?$/);
  if (m) return ['Cauliflower', m[2] ? `${m[1]} (${m[2]})` : m[1]];
  m = product.match(/^(Potato|Tomato) (\w+)(?:\((.+)\))?$/);
  if (m) return [m[1], m[3] ? `${m[2]} (${m[3]})` : m[2]];
  m = product.match(/^(.+?)\s*\((.+)\)$/);
  return m ? [m[1], m[2]] : [product, null];
}

async function main() {
  const repo = process.argv[2];
  if (!repo) throw new Error('usage: node prisma/import-kalimati.js <path-to-kalimati-clone>');
  const csvRoot = path.join(repo, 'data', 'csv');

  // Only the ASCII-named year folders; the Devanagari ones are a Nepali-language mirror.
  const files = fs.readdirSync(csvRoot).filter((y) => /^\d{4}$/.test(y)).flatMap((y) =>
    fs.readdirSync(path.join(csvRoot, y)).flatMap((m) =>
      fs.readdirSync(path.join(csvRoot, y, m)).map((d) => path.join(csvRoot, y, m, d))));

  const rows = new Map(); // "name|variety|date" -> row; last file wins on a duplicate
  for (const file of files) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).slice(1)) {
      if (!line.trim()) continue;
      const [date, product, unit, max, min, avg] = line.split(',');
      const [name, variety] = parseProduct(product.trim());
      rows.set(`${name}|${variety ?? ''}|${date}`, { name, variety, unit: UNITS[unit.trim().toUpperCase()] || 'kg', date, min: +min, max: +max, avg: +avg });
    }
  }

  // Drop products too sparse to train on: mirrors ml-service's rule (gaps up
  // to MAX_GAP days get interpolated; training uses the latest unbroken
  // stretch after any longer hole). MIN_DAYS = 7-day holdout + the 20
  // observations SARIMA and XGBoost each need on the remaining training part.
  const MAX_GAP = 31, MIN_DAYS = 7 + 20, DAY = 86400000;
  const datesByCrop = new Map();
  for (const r of rows.values()) {
    const key = `${r.name}|${r.variety ?? ''}`;
    if (!datesByCrop.has(key)) datesByCrop.set(key, []);
    datesByCrop.get(key).push(Date.parse(r.date));
  }
  const sufficient = new Set();
  const seasonal = new Set(); // has a break > MAX_GAP, so training only sees its latest season
  for (const [key, dates] of datesByCrop) {
    dates.sort((a, b) => a - b);
    let i = dates.length - 1;
    while (i > 0 && (dates[i] - dates[i - 1]) / DAY - 1 <= MAX_GAP) i--;
    if ((dates.at(-1) - dates[i]) / DAY + 1 >= MIN_DAYS) sufficient.add(key);
    if (i > 0) seasonal.add(key);
  }
  for (const [k, r] of rows) if (!sufficient.has(`${r.name}|${r.variety ?? ''}`)) rows.delete(k);
  console.log(`skipped ${datesByCrop.size - sufficient.size} products with < ${MIN_DAYS} usable days`);

  const prisma = new PrismaClient();
  try {
    const market = (await prisma.market.findFirst({ where: { name: MARKET.name } })) || (await prisma.market.create({ data: MARKET }));
    const cropIds = new Map();
    let created = 0;
    for (const r of rows.values()) {
      const key = `${r.name}|${r.variety ?? ''}`;
      if (cropIds.has(key)) continue;
      let crop = await prisma.crop.findFirst({ where: { name: r.name, variety: r.variety } });
      if (!crop) { crop = await prisma.crop.create({ data: { name: r.name, variety: r.variety, unit: r.unit } }); created++; }
      cropIds.set(key, crop.id);
    }

    // One CSV per crop: <category>/<id>-<name>-<seasonal|year-round>.csv
    const sorted = [...rows.values()].sort((a, b) => cropIds.get(`${a.name}|${a.variety ?? ''}`) - cropIds.get(`${b.name}|${b.variety ?? ''}`) || a.date.localeCompare(b.date));
    const files = new Map(); // path -> lines
    for (const r of sorted) {
      const key = `${r.name}|${r.variety ?? ''}`;
      const id = cropIds.get(key);
      const bucket = FRUITS.test(r.name) ? 'fruits' : OTHERS.test(r.name) ? 'others' : 'vegetables';
      const slug = `${r.name} ${r.variety ?? ''}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const file = path.join(bucket, `${id}-${slug}-${seasonal.has(key) ? 'seasonal' : 'year-round'}.csv`);
      if (!files.has(file)) files.set(file, []);
      files.get(file).push([id, market.id, r.date, r.min, r.max, r.avg, MARKET.name].join(','));
    }
    for (const bucket of ['fruits', 'vegetables', 'others']) {
      fs.rmSync(path.join(OUT_DIR, bucket), { recursive: true, force: true }); // drop files of renamed/removed crops
      fs.mkdirSync(path.join(OUT_DIR, bucket), { recursive: true });
      fs.rmSync(path.join(OUT_DIR, `${bucket}.csv`), { force: true }); // old combined file
    }
    for (const [file, lines] of files) fs.writeFileSync(path.join(OUT_DIR, file), [HEADER, ...lines].join('\n') + '\n');
    for (const bucket of ['fruits', 'vegetables', 'others']) {
      const names = [...files.keys()].filter((f) => f.startsWith(bucket + path.sep));
      console.log(`${bucket}/: ${names.length} files (${names.filter((f) => f.endsWith('-seasonal.csv')).length} seasonal)`);
    }
    console.log(`crops: ${cropIds.size} total, ${created} created; market ${market.id}`);

    // Load the same rows into historical_crop_prices; the (crop, market, date)
    // unique key makes re-runs only add days not already stored.
    const data = sorted.map((r) => ({
      cropId: cropIds.get(`${r.name}|${r.variety ?? ''}`),
      marketId: market.id,
      priceDate: new Date(`${r.date}T00:00:00Z`),
      minPrice: r.min,
      maxPrice: r.max,
      modalPrice: r.avg,
      source: MARKET.name,
    }));
    let inserted = 0;
    for (let i = 0; i < data.length; i += 5000) {
      inserted += (await prisma.historicalCropPrice.createMany({ data: data.slice(i, i + 5000), skipDuplicates: true })).count;
    }
    console.log(`historical_crop_prices: ${inserted} inserted, ${data.length - inserted} already present`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });

module.exports = { parseProduct };
