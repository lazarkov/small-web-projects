import { LANG } from './i18n';

/**
 * The home page's five timelines, picked for where the visitor is: their own
 * country's story first where we have one, then what people there most want
 * to watch (their wars, their empire, their explorers, space).
 *
 * The country is guessed on the device, from the clock's time zone, then the
 * browser's language region, then the page's language - nothing is sent
 * anywhere to find it. A timeline that doesn't exist in this build is
 * skipped and the set filled from the world default.
 */

/** Five timeline ids per audience. */
const SETS: Record<string, string[]> = {
  world: ['ww2', 'rome', 'new-york', 'usa', 'space'],
  us: ['usa', 'new-york', 'ww2', 'presidents', 'san-francisco'],
  ca: ['canada', 'ww2', 'usa', 'new-york', 'exploration'],
  gb: ['uk', 'london', 'ww2', 'ww1', 'rome'],
  au: ['ww2', 'uk', 'london', 'exploration', 'space'],
  in: ['india', 'ww2', 'empires', 'london', 'space'],
  southasia: ['india', 'empires', 'ww2', 'london', 'science'],
  de: ['germany', 'ww2', 'cold-war', 'ww1', 'paris'],
  fr: ['france', 'paris', 'ww2', 'ww1', 'rome'],
  es: ['spain', 'rome', 'exploration', 'ww2', 'paris'],
  latam: ['spain', 'exploration', 'ww2', 'new-york', 'space'],
  mx: ['spain', 'exploration', 'los-angeles', 'usa', 'ww2'],
  br: ['portugal', 'exploration', 'ww2', 'new-york', 'space'],
  pt: ['portugal', 'exploration', 'rome', 'ww2', 'paris'],
  it: ['italy', 'rome', 'ww2', 'ww1', 'paris'],
  nl: ['netherlands', 'ww2', 'new-york', 'exploration', 'ww1'],
  ru: ['russia', 'ww2', 'cold-war', 'space', 'ww1'],
  ua: ['ww2', 'cold-war', 'ww1', 'empires', 'space'],
  balkans: ['serbia', 'ww1', 'ww2', 'rome', 'cold-war'],
  pl: ['ww2', 'cold-war', 'ww1', 'germany', 'russia'],
  cn: ['china', 'shanghai', 'ww2', 'empires', 'space'],
  tw: ['ww2', 'japan', 'china', 'shanghai', 'tokyo'],
  jp: ['tokyo', 'japan', 'samurai', 'ww2', 'space'],
  kr: ['japan', 'tokyo', 'china', 'ww2', 'cold-war'],
  tr: ['empires', 'rome', 'ww1', 'ww2', 'egypt'],
  mideast: ['egypt', 'empires', 'rome', 'science', 'ww2'],
  ph: ['usa', 'ww2', 'exploration', 'japan', 'los-angeles'],
  sea: ['ww2', 'empires', 'exploration', 'shanghai', 'space'],
  africa: ['egypt', 'empires', 'ww2', 'exploration', 'paris'],
  za: ['uk', 'ww2', 'london', 'egypt', 'empires'],
};

/** Country (ISO 3166 alpha-2) -> audience. */
const AUDIENCE: Record<string, string> = {
  US: 'us', CA: 'ca', GB: 'gb', IE: 'gb', AU: 'au', NZ: 'au',
  IN: 'in', PK: 'southasia', BD: 'southasia', LK: 'southasia', NP: 'southasia',
  DE: 'de', AT: 'de', CH: 'de', FR: 'fr', BE: 'fr', LU: 'fr',
  ES: 'es', MX: 'mx', AR: 'latam', CO: 'latam', PE: 'latam', CL: 'latam', VE: 'latam', EC: 'latam', UY: 'latam', BO: 'latam', PY: 'latam', CU: 'latam', DO: 'latam', GT: 'latam', CR: 'latam', PA: 'latam',
  BR: 'br', PT: 'pt', IT: 'it', NL: 'nl',
  RU: 'ru', BY: 'ru', KZ: 'ru', UA: 'ua',
  RS: 'balkans', HR: 'balkans', BA: 'balkans', ME: 'balkans', MK: 'balkans', SI: 'balkans',
  PL: 'pl', CZ: 'pl', SK: 'pl', LT: 'pl', LV: 'pl', EE: 'pl', HU: 'pl', RO: 'pl', BG: 'pl',
  CN: 'cn', HK: 'cn', MO: 'cn', SG: 'cn', TW: 'tw', JP: 'jp', KR: 'kr',
  TR: 'tr', GR: 'tr', CY: 'tr',
  EG: 'mideast', SA: 'mideast', AE: 'mideast', IL: 'mideast', JO: 'mideast', IQ: 'mideast', IR: 'mideast', MA: 'mideast', DZ: 'mideast', TN: 'mideast', QA: 'mideast', KW: 'mideast', LB: 'mideast',
  PH: 'ph', ID: 'sea', VN: 'sea', TH: 'sea', MY: 'sea',
  NG: 'africa', KE: 'africa', GH: 'africa', ET: 'africa', TZ: 'africa', UG: 'africa', ZA: 'za',
};

/** IANA time zone -> country, for the zones most visitors are in. */
const ZONES: Record<string, string> = {
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Berlin': 'DE', 'Europe/Vienna': 'AT', 'Europe/Zurich': 'CH',
  'Europe/Paris': 'FR', 'Europe/Brussels': 'BE', 'Europe/Luxembourg': 'LU', 'Europe/Madrid': 'ES', 'Atlantic/Canary': 'ES',
  'Europe/Lisbon': 'PT', 'Atlantic/Azores': 'PT', 'Atlantic/Madeira': 'PT', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL',
  'Europe/Moscow': 'RU', 'Europe/Samara': 'RU', 'Europe/Volgograd': 'RU', 'Europe/Kaliningrad': 'RU', 'Asia/Yekaterinburg': 'RU',
  'Asia/Novosibirsk': 'RU', 'Asia/Omsk': 'RU', 'Asia/Krasnoyarsk': 'RU', 'Asia/Irkutsk': 'RU', 'Asia/Vladivostok': 'RU',
  'Europe/Minsk': 'BY', 'Asia/Almaty': 'KZ', 'Europe/Kiev': 'UA', 'Europe/Kyiv': 'UA',
  'Europe/Belgrade': 'RS', 'Europe/Zagreb': 'HR', 'Europe/Sarajevo': 'BA', 'Europe/Podgorica': 'ME', 'Europe/Skopje': 'MK',
  'Europe/Ljubljana': 'SI', 'Europe/Warsaw': 'PL', 'Europe/Prague': 'CZ', 'Europe/Bratislava': 'SK', 'Europe/Vilnius': 'LT',
  'Europe/Riga': 'LV', 'Europe/Tallinn': 'EE', 'Europe/Budapest': 'HU', 'Europe/Bucharest': 'RO', 'Europe/Sofia': 'BG',
  'Europe/Istanbul': 'TR', 'Europe/Athens': 'GR', 'Asia/Nicosia': 'CY',
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Karachi': 'PK', 'Asia/Dhaka': 'BD', 'Asia/Colombo': 'LK', 'Asia/Kathmandu': 'NP',
  'Asia/Shanghai': 'CN', 'Asia/Chongqing': 'CN', 'Asia/Urumqi': 'CN', 'Asia/Harbin': 'CN', 'Asia/Hong_Kong': 'HK', 'Asia/Macau': 'MO',
  'Asia/Singapore': 'SG', 'Asia/Taipei': 'TW', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR',
  'Asia/Manila': 'PH', 'Asia/Jakarta': 'ID', 'Asia/Makassar': 'ID', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Saigon': 'VN',
  'Asia/Bangkok': 'TH', 'Asia/Kuala_Lumpur': 'MY',
  'Africa/Cairo': 'EG', 'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Asia/Jerusalem': 'IL', 'Asia/Tel_Aviv': 'IL', 'Asia/Amman': 'JO',
  'Asia/Baghdad': 'IQ', 'Asia/Tehran': 'IR', 'Africa/Casablanca': 'MA', 'Africa/Algiers': 'DZ', 'Africa/Tunis': 'TN',
  'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW', 'Asia/Beirut': 'LB',
  'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE', 'Africa/Accra': 'GH', 'Africa/Addis_Ababa': 'ET', 'Africa/Dar_es_Salaam': 'TZ',
  'Africa/Kampala': 'UG', 'Africa/Johannesburg': 'ZA',
  'Pacific/Auckland': 'NZ', 'Pacific/Honolulu': 'US',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Phoenix': 'US',
  'America/Anchorage': 'US', 'America/Detroit': 'US', 'America/Boise': 'US', 'America/Juneau': 'US', 'America/Puerto_Rico': 'US',
  'America/Toronto': 'CA', 'America/Montreal': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA',
  'America/Halifax': 'CA', 'America/St_Johns': 'CA', 'America/Regina': 'CA', 'America/Moncton': 'CA', 'America/Whitehorse': 'CA',
  'America/Mexico_City': 'MX', 'America/Cancun': 'MX', 'America/Monterrey': 'MX', 'America/Tijuana': 'MX', 'America/Merida': 'MX',
  'America/Chihuahua': 'MX', 'America/Hermosillo': 'MX', 'America/Mazatlan': 'MX',
  'America/Sao_Paulo': 'BR', 'America/Bahia': 'BR', 'America/Fortaleza': 'BR', 'America/Recife': 'BR', 'America/Manaus': 'BR',
  'America/Belem': 'BR', 'America/Cuiaba': 'BR', 'America/Porto_Velho': 'BR',
  'America/Buenos_Aires': 'AR', 'America/Bogota': 'CO', 'America/Lima': 'PE', 'America/Santiago': 'CL', 'America/Caracas': 'VE',
  'America/Guayaquil': 'EC', 'America/Montevideo': 'UY', 'America/La_Paz': 'BO', 'America/Asuncion': 'PY', 'America/Havana': 'CU',
  'America/Santo_Domingo': 'DO', 'America/Guatemala': 'GT', 'America/Costa_Rica': 'CR', 'America/Panama': 'PA',
};
const ZONE_PREFIX: [string, string][] = [
  ['Australia/', 'AU'], ['America/Indiana/', 'US'], ['America/Kentucky/', 'US'], ['America/North_Dakota/', 'US'], ['America/Argentina/', 'AR'],
];
/** The page's language -> the country most of its readers are in. */
const LANG_COUNTRY: Record<string, string> = { es: 'ES', it: 'IT', de: 'DE', ru: 'RU', uk: 'UA', hi: 'IN', zh: 'CN', sh: 'RS', ja: 'JP' };

/** The visitor's likely country, or '' if there's nothing to go on. */
export function visitorCountry(): string {
  // ?country=JP - to see another country's picks.
  const forced = new URLSearchParams(location.search).get('country')?.toUpperCase();
  if (forced && /^[A-Z]{2}$/.test(forced)) return forced;
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
    const c = ZONES[zone] ?? ZONE_PREFIX.find(([p]) => zone.startsWith(p))?.[1];
    if (c) return c;
  } catch {
    /* no Intl: fall through */
  }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const region = tag?.match(/-([A-Z]{2})\b/i)?.[1]?.toUpperCase();
    // en-US is most English browsers' default, wherever they are: US time zones already say US.
    if (region && region !== 'US' && AUDIENCE[region]) return region;
  }
  return LANG_COUNTRY[LANG] ?? '';
}

/** Five timeline ids for the visitor, all present in `available`. */
export function recommended(available: Set<string>, country = visitorCountry()): { ids: string[]; audience: string } {
  const audience = AUDIENCE[country] ?? 'world';
  const ids: string[] = [];
  for (const id of [...SETS[audience], ...SETS.world, 'presidents', 'power', 'solar'])
    if (available.has(id) && !ids.includes(id) && ids.length < 5) ids.push(id);
  return { ids, audience };
}
