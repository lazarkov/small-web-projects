export interface HighScore { name: string; score: number; }

const KEY = 'steam-punk.scores.v1';
const DEFAULTS: HighScore[] = [
  { name: 'DFT', score: 120000 }, { name: 'GEA', score: 90000 }, { name: 'RON', score: 70000 }, { name: 'HCH', score: 50000 }, { name: 'SBY', score: 30000 },
  { name: 'NEO', score: 20000 }, { name: 'KOB', score: 12000 }, { name: 'TKY', score: 8000 }, { name: 'YAM', score: 4000 }, { name: 'ZZZ', score: 1000 },
];

export function loadScores(): HighScore[] {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(s) && s.length) return s.slice(0, 10);
  } catch { /* fall through */ }
  return DEFAULTS.slice();
}

export function qualifies(score: number): boolean {
  const s = loadScores();
  return score > 0 && (s.length < 10 || score > s[s.length - 1].score);
}

/** Saves a run under the fighter's name (up to 6 letters). Returns the table and the new entry's rank (-1 if off it). */
export function saveScore(name: string, score: number): { top: HighScore[]; rank: number } {
  const s = loadScores();
  const entry = { name: name.toUpperCase().slice(0, 6).trim() || 'KAI', score };
  s.push(entry);
  s.sort((a, b) => b.score - a.score);
  const top = s.slice(0, 10);
  try { localStorage.setItem(KEY, JSON.stringify(top)); } catch { /* private mode */ }
  return { top, rank: top.indexOf(entry) };
}
