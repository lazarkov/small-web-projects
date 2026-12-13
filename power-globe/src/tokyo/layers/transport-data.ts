/**
 * The transport layer's data: the formats of rail.json and roads.json, and
 * small built-in fallbacks (the main lines, roughly drawn) used until those
 * files exist; the water routes ships keep to; Haneda's runways by era.
 * [lon, lat] everywhere.
 */

export type LL = [number, number];

export type RailKind = 'jr' | 'private' | 'subway' | 'shinkansen' | 'monorail' | 'tram';

export interface RailLine {
  name: string;
  kind: RailKind;
  opened: number;
  closed: number | null;
  line: LL[];
  color: string | null;
  elevated: boolean;
}

export interface RoadLine {
  kind: 'expressway' | 'arterial';
  opened: number | null;
  line: LL[];
  name?: string;
}

export interface LandData {
  land: LL[][];
  holes?: LL[][];
  rivers?: { name: string; width: number; line: LL[] }[];
}

// Stations along the fallback lines (approximate).
const TOKYO: LL = [139.7671, 35.6812];
const KANDA: LL = [139.7708, 35.6918];
const AKIHABARA: LL = [139.7741, 35.6984];
const UENO: LL = [139.777, 35.7138];
const NIPPORI: LL = [139.771, 35.7281];
const TABATA: LL = [139.761, 35.7381];
const IKEBUKURO: LL = [139.7109, 35.7295];
const SHINJUKU: LL = [139.7006, 35.6896];
const SHIBUYA: LL = [139.7016, 35.658];
const SHINAGAWA: LL = [139.7387, 35.6285];
const SHIMBASHI: LL = [139.7584, 35.6663];
const HAMAMATSUCHO: LL = [139.7572, 35.6555];
const YURAKUCHO: LL = [139.7631, 35.6751];

const YAMANOTE: LL[] = [
  TOKYO, KANDA, AKIHABARA, [139.7747, 35.7075], UENO, [139.778, 35.7215], NIPPORI, [139.7668, 35.732], TABATA,
  [139.7468, 35.7365], [139.7393, 35.7334], [139.7286, 35.7318], IKEBUKURO, [139.7066, 35.7212], [139.7038, 35.7126],
  [139.7003, 35.7012], SHINJUKU, [139.702, 35.683], [139.7027, 35.6702], SHIBUYA, [139.7101, 35.6467], [139.7158, 35.634],
  [139.7238, 35.6262], [139.7286, 35.6197], SHINAGAWA, [139.7404, 35.6355], [139.7476, 35.6457], HAMAMATSUCHO,
  SHIMBASHI, YURAKUCHO, TOKYO,
];

export const FALLBACK_RAIL: RailLine[] = [
  {
    name: 'Tōkaidō Main Line', kind: 'jr', opened: 1872, closed: null, color: '#f68b1e', elevated: false,
    line: [[139.7618, 35.6652], HAMAMATSUCHO, [139.7476, 35.6457], [139.7404, 35.6355], SHINAGAWA, [139.733, 35.61], [139.7275, 35.6055], [139.716, 35.588], [139.703, 35.567], [139.697, 35.5313], [139.6757, 35.5085], [139.655, 35.483], [139.632, 35.4655]],
  },
  { name: 'Tōkaidō Line (Tokyo - Shimbashi viaduct)', kind: 'jr', opened: 1910, closed: null, color: '#f68b1e', elevated: true, line: [TOKYO, YURAKUCHO, SHIMBASHI, [139.7618, 35.6652]] },
  { name: 'Yamanote Line', kind: 'jr', opened: 1885, closed: null, color: '#9acd32', elevated: false, line: YAMANOTE },
  {
    name: 'Chūō Line', kind: 'jr', opened: 1889, closed: null, color: '#f15a22', elevated: false,
    line: [TOKYO, KANDA, [139.765, 35.6995], [139.7535, 35.702], [139.745, 35.702], [139.7357, 35.6916], [139.7302, 35.686], [139.7202, 35.6802], [139.7114, 35.6812], [139.702, 35.683], SHINJUKU, [139.6974, 35.7011], [139.6826, 35.7066], [139.6657, 35.7056], [139.6497, 35.7053], [139.6355, 35.7047], [139.6201, 35.7044], [139.5993, 35.7037], [139.5799, 35.7032], [139.5606, 35.7027], [139.5435, 35.7022], [139.5068, 35.7011], [139.4807, 35.7006], [139.4552, 35.699]],
  },
  {
    name: 'Tōhoku Main Line', kind: 'jr', opened: 1883, closed: null, color: '#00b2e5', elevated: false,
    line: [UENO, [139.778, 35.7215], NIPPORI, TABATA, [139.7457, 35.7473], [139.7381, 35.7529], [139.7268, 35.7637], [139.7206, 35.778], [139.7173, 35.8017], [139.7136, 35.8152], [139.6907, 35.8279], [139.672, 35.845]],
  },
  {
    name: 'Sōbu Line', kind: 'jr', opened: 1894, closed: null, color: '#ffd400', elevated: true,
    line: [AKIHABARA, [139.785, 35.6975], [139.7934, 35.6965], [139.8146, 35.6966], [139.8335, 35.6982], [139.8573, 35.7067], [139.8802, 35.7177], [139.9032, 35.7211], [139.9301, 35.7158], [139.9489, 35.7094], [139.9846, 35.7021], [140.02, 35.69], [140.06, 35.665]],
  },
  {
    name: 'Tōkaidō Shinkansen', kind: 'shinkansen', opened: 1964, closed: null, color: '#1f4ea8', elevated: true,
    line: [TOKYO, YURAKUCHO, SHIMBASHI, HAMAMATSUCHO, [139.7476, 35.6457], SHINAGAWA, [139.733, 35.616], [139.7225, 35.6045], [139.706, 35.5955], [139.686, 35.587], [139.6705, 35.5795], [139.655, 35.565], [139.64, 35.54], [139.6255, 35.52], [139.6175, 35.5079], [139.598, 35.488], [139.575, 35.47], [139.55, 35.455]],
  },
  {
    name: 'Tōhoku Shinkansen', kind: 'shinkansen', opened: 1991, closed: null, color: '#0f8a4a', elevated: true,
    line: [TOKYO, KANDA, AKIHABARA, UENO, NIPPORI, [139.758, 35.7445], [139.7365, 35.7585], [139.721, 35.7795], [139.7045, 35.809], [139.69, 35.835], [139.68, 35.849]],
  },
  {
    name: 'Tokyo Monorail', kind: 'monorail', opened: 1964, closed: null, color: '#0067c0', elevated: true,
    line: [HAMAMATSUCHO, [139.7545, 35.648], [139.7505, 35.637], [139.75, 35.6227], [139.7475, 35.608], [139.747, 35.595], [139.7495, 35.581], [139.747, 35.569], [139.7545, 35.561], [139.759, 35.556], [139.7655, 35.5515], [139.7745, 35.5495], [139.7845, 35.549]],
  },
  {
    name: 'Keikyū Main Line', kind: 'private', opened: 1904, closed: null, color: '#e5171f', elevated: false,
    line: [SHINAGAWA, [139.7343, 35.6202], [139.7317, 35.6104], [139.7287, 35.6018], [139.7233, 35.5875], [139.7178, 35.5757], [139.7158, 35.5626], [139.7025, 35.533], [139.6835, 35.5115], [139.66, 35.485], [139.636, 35.4665]],
  },
  {
    name: 'Odakyū Line', kind: 'private', opened: 1927, closed: null, color: '#2288cc', elevated: false,
    line: [SHINJUKU, [139.6871, 35.6831], [139.6857, 35.6735], [139.6705, 35.6683], [139.6557, 35.6646], [139.6344, 35.6553], [139.6152, 35.6418], [139.5956, 35.6389], [139.5747, 35.6372], [139.5478, 35.6253], [139.5139, 35.6106], [139.48, 35.6]],
  },
  {
    name: 'Ginza (Sakura-dōri) tram', kind: 'tram', opened: 1903, closed: 1967, color: null, elevated: false,
    line: [SHINAGAWA, [139.7415, 35.6372], [139.7475, 35.6455], [139.7535, 35.6575], [139.7584, 35.6663], [139.7653, 35.6717], [139.7697, 35.6766], [139.7737, 35.6838], [139.772, 35.693], [139.7735, 35.7025], [139.774, 35.71], [139.785, 35.7105], [139.7967, 35.7101]],
  },
  {
    name: 'Shinjuku-dōri tram', kind: 'tram', opened: 1903, closed: 1970, color: null, elevated: false,
    line: [[139.704, 35.6905], [139.718, 35.688], [139.7302, 35.686], [139.741, 35.684], [139.746, 35.682], [139.753, 35.6765], [139.759, 35.6735], [139.765, 35.672], [139.775, 35.67]],
  },
  {
    name: 'Toden Arakawa Line', kind: 'tram', opened: 1913, closed: null, color: null, elevated: false,
    line: [[139.7913, 35.7322], [139.78, 35.7425], [139.766, 35.7495], [139.746, 35.753], [139.7385, 35.752], [139.732, 35.74], [139.726, 35.73], [139.7175, 35.722], [139.719, 35.71]],
  },
];

/** The toden's main street lines (1903 - c.1970), gone from today's maps; drawn as centre lines. */
export const HISTORIC_TRAMS: RailLine[] = FALLBACK_RAIL.filter((l) => l.kind === 'tram' && l.closed).concat([
  {
    name: 'Yasukuni-dōri tram', kind: 'tram', opened: 1903, closed: 1970, color: null, elevated: false,
    line: [[139.706, 35.6935], [139.72, 35.6915], [139.729, 35.6905], [139.736, 35.692], [139.745, 35.695], [139.751, 35.6955], [139.758, 35.6955], [139.766, 35.6955], [139.772, 35.6945], [139.784, 35.694], [139.793, 35.695]],
  },
  {
    name: 'Aoyama-dōri tram', kind: 'tram', opened: 1911, closed: 1968, color: null, elevated: false,
    line: [[139.702, 35.659], [139.71, 35.663], [139.72, 35.668], [139.73, 35.672], [139.737, 35.676], [139.743, 35.67], [139.749, 35.668], [139.755, 35.6665], [139.7584, 35.6663]],
  },
]);

export const FALLBACK_ROADS: RoadLine[] = [
  // Route 1 Haneda: the first Shuto section (Kyōbashi - Shibaura 1962), to Haneda for the 1964 Olympics.
  { kind: 'expressway', opened: 1962, name: 'Route 1', line: [[139.7697, 35.6745], [139.763, 35.6685], [139.759, 35.656], [139.7535, 35.645], [139.7555, 35.635], [139.7545, 35.62], [139.7505, 35.6], [139.7495, 35.585], [139.752, 35.565], [139.758, 35.553]] },
  // The Nihonbashi section over the river (1963): Edobashi JCT west to Kandabashi.
  { kind: 'expressway', opened: 1963, name: 'C1 Nihonbashi', line: [[139.779, 35.6838], [139.7765, 35.684], [139.7745, 35.684], [139.772, 35.686], [139.77, 35.688], [139.767, 35.6898], [139.764, 35.691]] },
  { kind: 'expressway', opened: 1964, name: 'C1 Inner Circular', line: [[139.764, 35.691], [139.757, 35.691], [139.7525, 35.6905], [139.7465, 35.686], [139.744, 35.68], [139.7465, 35.6735], [139.744, 35.6675], [139.74, 35.665], [139.74, 35.6565], [139.749, 35.6575], [139.759, 35.656], [139.763, 35.6685], [139.7697, 35.6745], [139.7735, 35.678], [139.779, 35.6838]] },
  { kind: 'expressway', opened: 1964, name: 'Route 4 Shinjuku', line: [[139.744, 35.68], [139.737, 35.6815], [139.728, 35.683], [139.715, 35.6825], [139.7, 35.683], [139.687, 35.68], [139.665, 35.678], [139.64, 35.679], [139.615, 35.683], [139.59, 35.684]] },
  { kind: 'expressway', opened: 1965, name: 'Route 3 Shibuya', line: [[139.74, 35.665], [139.731, 35.663], [139.72, 35.661], [139.702, 35.656], [139.685, 35.65], [139.665, 35.643], [139.635, 35.632], [139.61, 35.62]] },
  { kind: 'expressway', opened: 1971, name: 'Route 6 Mukōjima', line: [[139.779, 35.6838], [139.788, 35.681], [139.795, 35.69], [139.8, 35.7], [139.806, 35.711], [139.812, 35.722], [139.823, 35.738], [139.835, 35.755]] },
  { kind: 'expressway', opened: 1976, name: 'Bayshore Route', line: [[139.758, 35.55], [139.763, 35.575], [139.768, 35.598], [139.7755, 35.615], [139.788, 35.626], [139.805, 35.635], [139.828, 35.642], [139.86, 35.645], [139.9, 35.641], [139.95, 35.635], [140.0, 35.625], [140.05, 35.605]] },
  { kind: 'expressway', opened: 1993, name: 'Rainbow Bridge', line: [[139.7545, 35.64], [139.7595, 35.6385], [139.7645, 35.636], [139.7695, 35.633], [139.7745, 35.6305], [139.779, 35.627]] },
];

/** Shipping lanes in the bay, from offshore (start) to port (end); clipped where they meet land. */
export const BAY_ROUTES: LL[][] = [
  [[139.84, 35.455], [139.845, 35.5], [139.84, 35.55], [139.826, 35.585], [139.808, 35.603], [139.793, 35.61]],
  [[139.88, 35.455], [139.885, 35.52], [139.87, 35.575], [139.85, 35.615], [139.83, 35.628]],
  [[139.79, 35.455], [139.805, 35.49], [139.81, 35.53], [139.825, 35.56]],
  [[139.95, 35.47], [139.93, 35.53], [139.905, 35.585], [139.88, 35.62]],
  [[140.06, 35.5], [140.0, 35.54], [139.94, 35.57], [139.88, 35.59], [139.84, 35.6]],
];

/** Old shore routes (Edo, Meiji): ships came close in to Shinagawa and the mouth of the Sumida. */
export const OLD_BAY_ROUTES: LL[][] = [
  [[139.82, 35.455], [139.83, 35.52], [139.815, 35.575], [139.79, 35.615], [139.77, 35.645], [139.775, 35.66]],
  [[139.86, 35.46], [139.86, 35.53], [139.84, 35.58], [139.81, 35.62], [139.79, 35.645]],
  [[139.8, 35.455], [139.79, 35.51], [139.78, 35.56], [139.762, 35.6], [139.752, 35.615]],
  [[139.92, 35.48], [139.9, 35.55], [139.87, 35.6], [139.83, 35.635], [139.8, 35.652]],
];

/** The Sumida from Senju to its mouth (fallback until land.json has rivers). */
export const SUMIDA: LL[] = [
  [139.8015, 35.7455], [139.807, 35.736], [139.8085, 35.729], [139.807, 35.722], [139.8035, 35.716], [139.7995, 35.7105],
  [139.797, 35.7075], [139.7945, 35.7045], [139.792, 35.701], [139.7905, 35.6955], [139.793, 35.689], [139.792, 35.6855],
  [139.7905, 35.6818], [139.787, 35.677], [139.782, 35.6715], [139.777, 35.6665], [139.7745, 35.6625], [139.772, 35.657],
];

/** Nihonbashi river, Sumida to Nihonbashi (Edo's waterfront market). */
export const NIHONBASHI_RIVER: LL[] = [[139.787, 35.6785], [139.7815, 35.6805], [139.779, 35.6825], [139.7765, 35.684], [139.7745, 35.684], [139.772, 35.686], [139.769, 35.6885]];

/** Perry's squadron: in from the south down the bay, to anchor off Haneda / Shinagawa. */
export const BLACK_SHIPS_ROUTE: LL[] = [[139.8, 35.448], [139.825, 35.48], [139.85, 35.515], [139.852, 35.545], [139.838, 35.568], [139.815, 35.58], [139.8, 35.585]];

/** Haneda: a runway is [south threshold, north end], landings from the south (34), take-offs to the north. */
export interface RunwayEra {
  from: number;
  to: number;
  arrive: [LL, LL];
  depart: [LL, LL];
  width: number;
}
export const RUNWAYS: RunwayEra[] = [
  { from: 1931, to: 1955, arrive: [[139.7655, 35.5455], [139.761, 35.5525]], depart: [[139.7655, 35.5455], [139.761, 35.5525]], width: 3 },
  { from: 1955, to: 1988, arrive: [[139.766, 35.542], [139.754, 35.563]], depart: [[139.766, 35.542], [139.754, 35.563]], width: 4.5 },
  { from: 1988, to: 1e4, arrive: [[139.7838, 35.5379], [139.7697, 35.5627]], depart: [[139.8008, 35.5444], [139.7867, 35.5692]], width: 6 },
];
/** Runway D, on its island (2010). */
export const RUNWAY_D: [LL, LL] = [[139.8128, 35.5207], [139.8327, 35.5351]];
