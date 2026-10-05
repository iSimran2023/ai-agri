// Fetch today's price table from kalimatimarket.gov.np and add it for the
// crops already in the DB: one row per crop into historical_crop_prices and
// appended to that crop's ml-service CSV. Products not in the DB are skipped,
// never created. Re-runnable: a date already stored is not added twice.
//
// Usage: node prisma/fetch-kalimati-today.js   (schedule once a day, afternoon NPT)
const fs = require('fs');
const path = require('path');
const https = require('https');
const dns = require('dns');
const { PrismaClient } = require('@prisma/client');
const { parseProduct } = require('./import-kalimati');

const HOST = 'kalimatimarket.gov.np';
const MARKET_NAME = 'Kalimati Fruits and Vegetable Market';
const DATASETS = path.resolve(__dirname, '../../ml-service/datasets');

// Some local resolvers return a private IP for this host; ask DNS-over-HTTPS
// first and fall back to the system resolver.
async function resolveHost() {
  try {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${HOST}&type=A`, { headers: { accept: 'application/dns-json' } });
    const ip = (await res.json()).Answer?.find((a) => a.type === 1)?.data;
    if (ip) return ip;
  } catch { /* fall through */ }
  return (await dns.promises.lookup(HOST)).address;
}

function get(ip, urlPath, cookie) {
  return new Promise((resolve, reject) => {
    const req = https.get({ host: HOST, path: urlPath, headers: { cookie, 'user-agent': 'Mozilla/5.0' }, lookup: (_h, opts, cb) => (opts.all ? cb(null, [{ address: ip, family: 4 }]) : cb(null, ip, 4)), timeout: 60000 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, cookies: (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; '), body }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

const text = (html) => html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
const price = (s) => Number(s.replace(/[^0-9.]/g, ''));

async function main() {
  const ip = await resolveHost();
  const lang = await get(ip, '/lang/en', ''); // switches this session to the English table
  const page = await get(ip, '/price', lang.cookies);
  if (page.status !== 200) throw new Error(`GET /price returned ${page.status}`);

  const heading = page.body.match(/Information\s*-\s*([A-Za-z]+ \d{1,2}, \d{4})/);
  if (!heading) throw new Error('price date not found on the page (site layout changed, or it served Nepali)');
  const date = new Date(Date.parse(`${heading[1]} 00:00 UTC`)).toISOString().slice(0, 10);

  const table = page.body.slice(page.body.indexOf('<tbody'), page.body.indexOf('</tbody>'));
  const rows = [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => text(c[1])));
  if (!rows.length) throw new Error(`no price rows for ${date}`);

  const prisma = new PrismaClient();
  try {
    const market = await prisma.market.findFirst({ where: { name: MARKET_NAME } });
    if (!market) throw new Error(`market "${MARKET_NAME}" not in DB`);
    const crops = await prisma.crop.findMany({ where: { deletedAt: null } });
    const csvFiles = ['fruits', 'vegetables', 'others'].flatMap((b) => (fs.existsSync(path.join(DATASETS, b)) ? fs.readdirSync(path.join(DATASETS, b)).map((f) => path.join(DATASETS, b, f)) : []));

    let added = 0;
    let appended = 0;
    for (const [product, , min, max, avg] of rows) {
      const [name, variety] = parseProduct(product);
      const crop = crops.find((c) => c.name === name && (c.variety ?? null) === (variety ?? null));
      if (!crop) continue;
      const row = { cropId: crop.id, marketId: market.id, priceDate: new Date(`${date}T00:00:00Z`), minPrice: price(min), maxPrice: price(max), modalPrice: price(avg), source: MARKET_NAME };
      added += (await prisma.historicalCropPrice.createMany({ data: [row], skipDuplicates: true })).count;

      const csv = csvFiles.find((f) => path.basename(f).startsWith(`${crop.id}-`));
      if (!csv) continue;
      const content = fs.readFileSync(csv, 'utf8');
      if (content.includes(`,${date},`)) continue;
      const eol = content.includes('\r\n') ? '\r\n' : '\n';
      fs.appendFileSync(csv, [crop.id, market.id, date, row.minPrice, row.maxPrice, row.modalPrice, MARKET_NAME].join(',') + eol);
      appended++;
    }
    console.log(`${date}: ${rows.length} products on the page, ${added} rows added to DB, ${appended} CSVs appended`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
