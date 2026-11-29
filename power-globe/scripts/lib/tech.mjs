// The technology index: eight indicators, each assembled from one or more
// source series. Like the power index, every series is only ever compared
// within a single year (as shares of the world total, or per person against
// the world average), so series in different units can sit side by side in
// one indicator without being converted onto a common scale.
//
// Coverage is honest rather than complete. Before 1816 only science,
// inventions and urbanisation are measured - mostly because railways,
// telegraphs and computers did not exist yet, which the index reads as
// "this indicator is not active this year", not as zero for everyone.

import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createGunzip } from 'node:zlib';

/**
 * Indicators, with frontier-weighted defaults: science, inventions and
 * computing mark who is at the technological frontier, while the industrial
 * indicators mostly measure adoption of technology invented elsewhere.
 */
export const TECH_COMPONENTS = [
  {
    key: 'sci', label: 'Science', defaultWeight: 2.5,
    why: 'New knowledge is where every later technology starts.',
  },
  {
    key: 'inv', label: 'Inventions', defaultWeight: 2.5,
    why: 'Turning knowledge into new machines and processes is what moves the frontier.',
  },
  {
    key: 'cmp', label: 'Computing', defaultWeight: 2,
    why: 'The defining general-purpose technology of the last half century.',
  },
  {
    key: 'tel', label: 'Telecoms', defaultWeight: 1.25,
    why: 'Communication networks spread every other technology faster.',
  },
  {
    key: 'enr', label: 'Energy', defaultWeight: 1,
    why: 'Every machine runs on it, but burning more is adoption, not invention.',
  },
  {
    key: 'man', label: 'Manufacturing', defaultWeight: 1,
    why: 'Capacity to build at scale, much of it using technology from elsewhere.',
  },
  {
    key: 'ind', label: 'Industrialisation', defaultWeight: 1,
    why: 'How far the economy has left the farm - heavy industry and cities.',
  },
  {
    key: 'trn', label: 'Transport', defaultWeight: 1,
    why: 'Railways, steamships, cars and aircraft - mostly adopted, not invented.',
  },
];

/**
 * Source series. `comp` is the indicator the series feeds; `denom`, where set,
 * is the population series that matches the territory the source counts.
 * Correlates of War reports Austria-Hungary under Austria and the USSR under
 * Russia, with its own population for exactly that ground, and CHAT does the
 * same for Russia - dividing by today's Austria would make it 6x the world.
 */
export const TECH_SERIES = [
  { key: 't_steel', denom: 'd_cow', comp: 'ind', label: 'Iron & steel output' },
  { key: 't_urban', comp: 'ind', label: 'Urban population (to 1900)' },
  { key: 't_scientists', comp: 'sci', label: 'Notable scientists active (to 2000)' },
  { key: 't_nobel', comp: 'sci', label: 'Nobel science prizes (20-year window)' },
  { key: 't_articles', comp: 'sci', label: 'Scientific articles' },
  { key: 't_inventors', comp: 'inv', label: 'Notable inventors & engineers (to 2000)' },
  { key: 't_patents_hist', comp: 'inv', label: 'Patent filings (1883-1979)' },
  { key: 't_patents', comp: 'inv', label: 'Resident patent applications' },
  { key: 't_spindles', denom: 'd_chat', comp: 'man', label: 'Textile spindles' },
  { key: 't_mva', comp: 'man', label: 'Manufacturing value added' },
  { key: 't_pec', denom: 'd_cow', comp: 'enr', label: 'Primary energy (CoW)' },
  { key: 't_energy', comp: 'enr', label: 'Primary energy (Energy Institute)' },
  { key: 't_elec', denom: 'd_chat', comp: 'enr', label: 'Electricity generated' },
  { key: 't_rail', denom: 'd_chat', comp: 'trn', label: 'Railway network' },
  { key: 't_ships', denom: 'd_chat', comp: 'trn', label: 'Steam & motor shipping (to 1939)' },
  { key: 't_vehicles', denom: 'd_chat', comp: 'trn', label: 'Motor vehicles' },
  { key: 't_air', denom: 'd_chat', comp: 'trn', label: 'Air travel' },
  { key: 't_mail', denom: 'd_chat', comp: 'tel', label: 'Letters posted' },
  { key: 't_telegraph', denom: 'd_chat', comp: 'tel', label: 'Telegrams' },
  { key: 't_phone', denom: 'd_chat', comp: 'tel', label: 'Telephone lines' },
  { key: 't_mobile', comp: 'tel', label: 'Mobile subscriptions' },
  { key: 't_computers', denom: 'd_chat', comp: 'cmp', label: 'Personal computers' },
  { key: 't_internet', comp: 'cmp', label: 'Internet users' },
];

export const TECH_SOURCES = [
  {
    label: 'Technology adoption',
    cite: 'Comin & Hobijn, Cross-country Historical Adoption of Technology (CHAT), NBER (2009)',
  },
  {
    label: 'Notable scientists & inventors',
    cite: 'Laouenan et al., A cross-verified database of notable people, Scientific Data (2022), CC BY-SA 4.0',
  },
  { label: 'Nobel prizes', cite: 'Nobel Prize API v2.1 (physics, chemistry, medicine)' },
  { label: 'Historical patents', cite: 'WIPO Statistics Database, patent filings 1883-1979 (2015)' },
  {
    label: 'Modern technology series',
    cite: 'World Bank WDI and ITU via Our World in Data: patents, articles, manufacturing, internet, phones, air travel',
  },
  { label: 'Energy', cite: 'Energy Institute Statistical Review (2025) and Ember via Our World in Data' },
  { label: 'Urbanisation', cite: 'HYDE 3.3 via Our World in Data' },
];

const MIN_REPORTERS = 5;
const TAIL_FRACTION = 0.4;

const OWID = (slug) =>
  `https://ourworldindata.org/grapher/${slug}.csv?useColumnShortNames=true`;

/** Raw files this module needs, in the same shape as build-data's SOURCES. */
export const TECH_RAW = [
  { file: 'chat.csv', url: 'https://data.nber.org/data-appendix/w15319/FinalCHAT_72909.csv' },
  { file: 'notable-people.csv.gz', url: 'https://data.sciencespo.fr/api/access/datafile/4432' },
  { file: 'nobel.json', url: 'https://api.nobelprize.org/2.1/laureates?limit=2000' },
  {
    file: 'patents_filed_from_1883_to_1979.csv',
    zip: 'https://www.wipo.int/documents/2948119/3215563/wipo_ip_historical_data.zip',
  },
  { file: 'urbanization.csv', url: OWID('urbanization-last-500-years') },
  { file: 'internet-share.csv', url: OWID('share-of-individuals-using-the-internet') },
  { file: 'mobile-per100.csv', url: OWID('mobile-cellular-subscriptions-per-100-people') },
  { file: 'fixed-phone-per100.csv', url: OWID('fixed-telephone-subscriptions-per-100-people') },
  { file: 'manufacturing-share.csv', url: OWID('manufacturing-value-added-to-gdp') },
  { file: 'patents-per-million.csv', url: OWID('patent-applications-per-million') },
  { file: 'journal-articles.csv', url: OWID('scientific-and-technical-journal-articles') },
  { file: 'primary-energy.csv', url: OWID('primary-energy-cons') },
  { file: 'electricity.csv', url: OWID('electricity-generation') },
  { file: 'air-passengers.csv', url: OWID('air-passengers-carried') },
];

// ---------------------------------------------------------------------------
// Country names -> ISO3
// ---------------------------------------------------------------------------

/**
 * Names the sources use that OWID's list does not. Historical states map to
 * their modern core, matching how the power data treats successor states;
 * split states (the two Vietnams, the two Yemens) are summed by the caller.
 */
const NAME_ALIASES = {
  'us': 'USA', 'usa': 'USA', 'overseas territories of us': 'USA',
  'england': 'GBR', 'british empire': 'GBR',
  'the netherlands': 'NLD',
  'czech republic': 'CZE', 'czechoslovakia': 'CZE', 'slovak republic': 'SVK',
  'austriahungary': 'AUT', 'holy roman empire': 'DEU',
  'polishlithuanian commonwealth': 'POL', 'denmarknorway': 'DNK',
  'yugoslavia': 'SRB', 'macedonia': 'MKD', 'kosovo': 'XKX',
  'korean peninsula': 'KOR', 'northern cyprus': 'CYP',
  'bosniaherzegovina': 'BIH', 'burma': 'MMR', 'ivory coast': 'CIV',
  'democratic republic of the congo': 'COD', 'republic of the congo': 'COG',
  'swaziland': 'SWZ', 'venezuala': 'VEN',
  'indochina': 'VNM', 'north vietnam': 'VNM', 'south vietnam': 'VNM',
  'south yemen': 'YEM',
};

const normName = (s) => s.toLowerCase().replace(/_/g, ' ').replace(/[^a-z ]/g, '').trim();

export function makeNameResolver(owidNames) {
  const map = new Map();
  for (const [name, iso] of owidNames) map.set(normName(name), iso);
  for (const [alias, iso] of Object.entries(NAME_ALIASES)) map.set(alias, iso);
  const unmatched = new Set();
  const resolve = (name) => {
    if (!name) return null;
    const iso = map.get(normName(name));
    if (!iso) unmatched.add(name);
    return iso ?? null;
  };
  return { resolve, unmatched };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Sum into Map<iso, Map<year, value>> - several source names can share an ISO3. */
function addSum(store, iso, year, value) {
  if (!iso || !Number.isFinite(value) || value < 0) return;
  let m = store.get(iso);
  if (!m) store.set(iso, (m = new Map()));
  m.set(year, (m.get(year) ?? 0) + value);
}

/** An OWID grapher CSV as Map<iso, Map<year, value>> for its one value column. */
async function readOwid(readCsv, file) {
  const rows = await readCsv(file);
  const col = Object.keys(rows[0]).find(
    (k) => !['entity', 'code', 'year', 'owid_region'].includes(k)
  );
  const store = new Map();
  for (const r of rows) {
    if (!/^[A-Z]{3}$/.test(r.code) || r[col] === '') continue;
    addSum(store, r.code, +r.year, +r[col]);
  }
  return store;
}

/**
 * Stream the 2.3M-row notable-people CSV once and cache just the scientists
 * and inventors (about 80k rows) as a small TSV, so rebuilds skip the 1 GB
 * decompress.
 */
const SCIENCE_OCC = new Set(
  ('physicist chemist mathematician astronomer biologist botanist geologist scientist ' +
    'zoologist biochemist geneticist physiologist neuroscientist pathologist ' +
    'computer_scientist statistician meteorologist palaeontologist paleontologist ' +
    'ecologist entomologist ornithologist naturalist research researcher science ' +
    'microbiologist bacteriologist immunologist pharmacologist crystallographer ' +
    'mineralogist oceanographer geophysicist astrophysicist cosmologist biophysicist ' +
    'virologist anatomist embryologist mycologist ichthyologist herpetologist ' +
    'malacologist seismologist volcanologist epidemiologist toxicologist logician ' +
    'cryptographer').split(' ')
);
const INVENTOR_OCC = /inventor|engineer|aerospace/;

async function extractPeople(raw) {
  const cache = join(raw, 'people-sci.tsv');
  try {
    return await readFile(cache, 'utf8');
  } catch { /* build it */ }

  process.stdout.write('  extracting scientists & inventors from notable-people (one-off, ~30s)...\n');
  const stream = createReadStream(join(raw, 'notable-people.csv.gz')).pipe(createGunzip());
  stream.setEncoding('utf8');

  let header = null;
  let col = {};
  const out = [];
  let row = [];
  let field = '';
  let quoted = false;

  const emit = () => {
    if (!header) {
      header = row;
      col = Object.fromEntries(header.map((h, i) => [h, i]));
      return;
    }
    if (row[col.level1_main_occ] !== 'Discovery/Science') return;
    const occ = row[col.level3_main_occ];
    const group = SCIENCE_OCC.has(occ) ? 'S' : INVENTOR_OCC.test(occ) ? 'I' : null;
    if (!group) return;
    const birth = Math.trunc(Number(row[col.birth]));
    if (!(birth >= 1600 && birth <= 2000)) return;
    const death = row[col.death] === '' ? '' : Math.trunc(Number(row[col.death]));
    out.push(`${group}\t${birth}\t${death}\t${row[col.citizenship_1_b]}\t${row[col.number_wiki_editions] || 0}`);
  };

  for await (const chunk of stream) {
    for (let i = 0; i < chunk.length; i++) {
      const c = chunk[i];
      if (quoted) {
        if (c === '"') {
          if (chunk[i + 1] === '"') { field += '"'; i++; } else quoted = false;
        } else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); emit(); row = []; field = ''; }
      else if (c !== '\r') field += c;
    }
  }
  const text = out.join('\n');
  await writeFile(cache, text);
  return text;
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

/**
 * @param ctx.raw      raw-data directory
 * @param ctx.years    the YEARS array
 * @param ctx.readCsv  CSV reader for files in raw/
 * @param ctx.parseCsv CSV parser for text already in memory
 * @param ctx.densify  the build's densify()
 * @param ctx.resolve  country-name -> ISO3
 * @param ctx.isoFrom2 ISO2 -> ISO3 (for WIPO)
 * @param ctx.dense    Map<iso, { P: {values}, gdp: [] }> population and GDP
 * @param ctx.cow      Map<'irst'|'pec', Map<iso, Map<year, v>>> from the CoW file
 * @returns Map<iso, { series: Record<key, (number|null)[]>, flags: Uint8Array }>
 *   where flags hold, per year, the BEST provenance among the series present:
 *   a year is only marked estimated (2/3) when nothing behind it was observed.
 */
export async function buildTech(ctx) {
  const { raw, years, readCsv, parseCsv, densify, resolve, isoFrom2, dense, cow } = ctx;
  const Y0 = years[0];
  const Y1 = years[years.length - 1];
  const obs = Object.fromEntries(TECH_SERIES.map((s) => [s.key, new Map()]));

  // --- Correlates of War: iron & steel, primary energy (1816-2022) ---------
  obs.t_steel = cow.irst;
  obs.t_pec = cow.pec;
  const denoms = { d_cow: cow.tpop, d_chat: new Map() };

  // --- CHAT (1800-2008) ----------------------------------------------------
  const chat = await readCsv('chat.csv');
  const num = (v) => (v === '' || v == null ? NaN : Number(v));
  for (const r of chat) {
    const iso = resolve(r.country_name);
    const y = +r.year;
    if (!iso || y < Y0 || y > Y1) continue;
    addSum(obs.t_rail, iso, y, num(r.railline));
    // Steam-and-motor tonnage where it is reported, otherwise the separate
    // steam and motor columns, never both - they overlap.
    const sm = num(r.shipton_steammotor);
    const ships = Number.isFinite(sm)
      ? sm
      : (num(r.shipton_steam) || 0) + (num(r.shipton_motor) || 0) || NaN;
    addSum(obs.t_ships, iso, y, ships);
    const cars = (num(r.vehicle_car) || 0) + (num(r.vehicle_com) || 0);
    if (Number.isFinite(num(r.vehicle_car)) || Number.isFinite(num(r.vehicle_com))) {
      addSum(obs.t_vehicles, iso, y, cars);
    }
    addSum(obs.t_mail, iso, y, num(r.mail));
    addSum(obs.t_telegraph, iso, y, num(r.telegram));
    addSum(obs.t_computers, iso, y, num(r.computer));
    const spindles = (num(r.spindle_mule) || 0) + (num(r.spindle_ring) || 0);
    if (spindles > 0) addSum(obs.t_spindles, iso, y, spindles);
    // These CHAT columns are spliced with a modern series below.
    addSum(obs.t_elec, iso, y, num(r.elecprod));
    addSum(obs.t_phone, iso, y, num(r.telephone));
    addSum(obs.t_air, iso, y, num(r.aviationpkm));
    addSum(denoms.d_chat, iso, y, num(r.xlpopulation)); // thousands
  }

  // --- Notable scientists & inventors (active from age 25 to death or 75) --
  // Only people with articles in at least three Wikipedia language editions:
  // single-edition entries over-count whichever countries have the most
  // thorough local Wikipedia (German academics especially).
  const people = (await extractPeople(raw)).split('\n');
  const activeCount = { S: new Map(), I: new Map() };
  for (const line of people) {
    const [group, b, d, citizenship, editions] = line.split('\t');
    if (+editions < 3) continue;
    const iso = resolve(citizenship);
    if (!iso) continue;
    const birth = +b;
    const end = Math.min(d === '' ? birth + 75 : +d, birth + 75);
    for (let y = Math.max(birth + 25, Y0); y <= Math.min(end, 2000); y++) {
      addSum(activeCount[group], iso, y, 1);
    }
  }
  obs.t_scientists = activeCount.S;
  obs.t_inventors = activeCount.I;

  // --- Nobel prizes: physics, chemistry, medicine; 20-year rolling count ---
  const SCI_PRIZES = new Set(['Physics', 'Chemistry', 'Physiology or Medicine']);
  const nobel = JSON.parse(await readFile(join(raw, 'nobel.json'), 'utf8')).laureates;
  const awards = new Map();
  for (const laureate of nobel) {
    for (const p of laureate.nobelPrizes ?? []) {
      if (!SCI_PRIZES.has(p.category?.en)) continue;
      const [n, dnm] = (p.portion ?? '1').split('/').map(Number);
      const portion = dnm ? n / dnm : 1;
      // Credit the country of the institution at the time of the award;
      // fall back to birthplace for laureates with no listed affiliation.
      const countries = (p.affiliations ?? []).map((a) => a.countryNow?.en).filter(Boolean);
      if (countries.length === 0 && laureate.birth?.place?.countryNow?.en) {
        countries.push(laureate.birth.place.countryNow.en);
      }
      for (const c of countries) addSum(awards, resolve(c), +p.awardYear, portion / countries.length);
    }
  }
  for (const [iso, byYear] of awards) {
    for (let y = 1901; y <= Y1; y++) {
      let sum = 0;
      for (let k = y - 19; k <= y; k++) sum += byYear.get(k) ?? 0;
      if (sum > 0) addSum(obs.t_nobel, iso, y, sum);
    }
  }

  // --- WIPO patent filings 1883-1979, by office ----------------------------
  // Residents plus filings of unrecorded origin where an office splits its
  // count by origin; its total where it does not. Many offices, the US among
  // them, report only a total for most early years, and skipping those left
  // the series with no country at all in 1913.
  {
    const text = await readFile(join(raw, 'patents_filed_from_1883_to_1979.csv'), 'latin1');
    const body = text.slice(text.indexOf('filing_year'));
    const byOfficeYear = new Map();
    for (const r of parseCsv(body)) {
      const key = `${r.office_code}|${r.filing_year}`;
      let cell = byOfficeYear.get(key);
      if (!cell) byOfficeYear.set(key, (cell = { resident: 0, split: false, total: null }));
      const n = +r.filings;
      if (!Number.isFinite(n)) continue;
      if (r.origin_code === 'ZZ') cell.total = n;
      else if (r.origin_code === r.office_code || r.origin_code === 'XX') {
        cell.resident += n;
        cell.split = true;
      }
    }
    for (const [key, cell] of byOfficeYear) {
      const [office, y] = key.split('|');
      const value = cell.split ? cell.resident : cell.total;
      if (value != null) addSum(obs.t_patents_hist, isoFrom2(office), +y, value);
    }
  }

  // --- Modern series (World Bank, ITU, Energy Institute, Ember, HYDE) ------
  const popOf = (iso, y) => dense.get(iso)?.P.values[y - Y0] ?? null;
  const gdpOf = (iso, y) => dense.get(iso)?.gdp[y - Y0] ?? null;
  /** Convert a per-capita or share series into a national total. */
  const scaled = async (file, key, per, fromYear = Y0, toYear = Y1, base = popOf) => {
    for (const [iso, byYear] of await readOwid(readCsv, file)) {
      for (const [y, v] of byYear) {
        if (y < fromYear || y > toYear) continue;
        const b = base(iso, y);
        if (b != null) addSum(obs[key], iso, y, (v / per) * b);
      }
    }
  };
  await scaled('urbanization.csv', 't_urban', 100, Y0, 1900);
  await scaled('internet-share.csv', 't_internet', 100);
  await scaled('mobile-per100.csv', 't_mobile', 100);
  await scaled('patents-per-million.csv', 't_patents', 1e6);
  await scaled('manufacturing-share.csv', 't_mva', 100, Y0, Y1, gdpOf);

  // Spliced series: the modern source takes over from its first year, and the
  // CHAT values are kept only for the years before that. Mixing both inside one
  // year would put two different units into the same share calculation.
  const splice = async (file, key, fromYear, per = 1, base = null) => {
    const modern = await readOwid(readCsv, file);
    for (const byYear of obs[key].values()) {
      for (const y of [...byYear.keys()]) if (y >= fromYear) byYear.delete(y);
    }
    for (const [iso, byYear] of modern) {
      for (const [y, v] of byYear) {
        if (y < fromYear) continue;
        const b = base ? base(iso, y) : per;
        if (b != null) addSum(obs[key], iso, y, base ? (v / per) * b : v);
      }
    }
  };
  await splice('electricity.csv', 't_elec', 2000);
  await splice('fixed-phone-per100.csv', 't_phone', 1995, 100, popOf);
  await splice('air-passengers.csv', 't_air', 1994);

  for (const [iso, byYear] of await readOwid(readCsv, 'journal-articles.csv')) {
    for (const [y, v] of byYear) addSum(obs.t_articles, iso, y, v);
  }
  for (const [iso, byYear] of await readOwid(readCsv, 'primary-energy.csv')) {
    for (const [y, v] of byYear) addSum(obs.t_energy, iso, y, v);
  }

  // --- Densify -------------------------------------------------------------
  // Railways change slowly, so the network is carried forward from CHAT's last
  // year (2004) to the present and flagged; nothing else is carried that far.
  const DENSIFY = {
    t_rail: { maxGap: 15, carryForward: 21 },
    t_scientists: { maxGap: 1, carryForward: 0 },
    t_inventors: { maxGap: 1, carryForward: 0 },
    t_nobel: { maxGap: 1, carryForward: 0 },
    t_patents_hist: { maxGap: 10, carryForward: 0 },
    t_urban: { maxGap: 60, carryForward: 0 },
    t_steel: { maxGap: 10, carryForward: 3 },
    t_pec: { maxGap: 10, carryForward: 3 },
  };
  // Nothing counts before the technology existed. CHAT has a few rows that
  // break this (South Yemen "generating electricity" from 1750), and one such
  // row would take 100% of the world total in its year.
  // Ship tonnage is counted by flag of registry. After WWII flags of
  // convenience take over the series - Liberia and Panama would rank as
  // shipping superpowers - so it stops at 1939.
  const RETIRED = { t_ships: 1939 };
  const INVENTED = {
    t_ships: 1807, t_rail: 1825, t_telegraph: 1837, t_phone: 1876, t_elec: 1882,
    t_vehicles: 1886, t_air: 1919, t_computers: 1975, t_mobile: 1979,
  };

  const out = new Map();
  const isos = [...new Set(Object.values(obs).flatMap((m) => [...m.keys()]))];
  const dense_ = new Map(); // key -> iso -> { values, flags }
  for (const { key } of TECH_SERIES) {
    const byIso = new Map();
    for (const iso of isos) {
      const d = densify(obs[key].get(iso), DENSIFY[key] ?? { maxGap: 10, carryForward: 3 });
      const from = (INVENTED[key] ?? Y0) - Y0;
      const to = (RETIRED[key] ?? Y1) - Y0;
      for (let i = 0; i < years.length; i++) {
        if (i < from || i > to) { d.values[i] = null; d.flags[i] = 0; }
      }
      byIso.set(iso, d);
    }
    // A series only counts in years with enough countries reporting it.
    //  - At least MIN_REPORTERS: with fewer, shares are all-or-nothing - Canada
    //    is the only country with a 1980 computer count, which would make it
    //    100% of "computing".
    //  - At least TAIL_FRACTION of the series' peak over the previous 15 years:
    //    a fading tail is not a measurement either. CHAT's vehicle counts fall
    //    from 137 countries in 1990 to 7 in 2005, which left the US at 98%.
    const reporters = new Array(years.length).fill(0);
    for (let i = 0; i < years.length; i++) {
      for (const d of byIso.values()) if (d.values[i] != null && d.values[i] > 0) reporters[i]++;
    }
    for (let i = 0; i < years.length; i++) {
      const recentPeak = Math.max(...reporters.slice(Math.max(0, i - 15), i + 1));
      if (reporters[i] >= Math.max(MIN_REPORTERS, TAIL_FRACTION * recentPeak)) continue;
      for (const d of byIso.values()) { d.values[i] = null; d.flags[i] = 0; }
    }
    dense_.set(key, byIso);
  }

  for (const iso of isos) {
    const series = {};
    const flags = new Uint8Array(years.length);
    for (const { key } of TECH_SERIES) {
      const d = dense_.get(key).get(iso);
      series[key] = d.values.map((v) => (v == null ? null : +v.toPrecision(4)));
      for (let i = 0; i < years.length; i++) {
        const f = d.flags[i];
        if (f > 0 && (flags[i] === 0 || f < flags[i])) flags[i] = f;
      }
    }
    for (const [key, store] of Object.entries(denoms)) {
      const d = densify(store.get(iso), { maxGap: 15, carryForward: 3 });
      series[key] = d.values.map((v) => (v == null ? null : Math.round(v)));
    }
    out.set(iso, { series, flags });
  }
  return out;
}
