import { track } from './analytics';
import { t } from './i18n';
import { share, shareUrl } from './share';
import { formatYear } from './timescale';
import type { Tour, TourStop } from './tour';

/**
 * Quiz mode: any timeline's events, turned into a round of questions.
 *
 * The globe flies to each event's place and moment and asks one of three
 * kinds of question, each with context from the event's own story - the words
 * that would give the answer away blanked out:
 *
 *   which event  year, place and story -> four events
 *   when         the event, place and story (dates blanked) -> four years
 *   who          the event and story (names blanked) -> four people: who made
 *                a discovery, or who was in power / active at the time
 *
 * Wrong answers come from the same timeline, close in time, so they are
 * plausible. Three lives - a wrong
 * answer costs one. Two helps, once a game each: 50:50 removes two wrong
 * answers, and Wikipedia opens the question's source article. After each
 * answer the real story is shown, so the quiz teaches as it goes.
 *
 * Everything that would give an answer away - the event labels on the globe,
 * the marks under the slider, the story card, the side lists - is hidden while
 * a quiz runs (body.quiz-mode in style.css).
 */

const ROUND = 10;
const LIVES = 3;
/** Wrong answers are drawn from this many events nearest in time. */
const NEAREST = 6;
const LETTERS = ['A', 'B', 'C', 'D'];

type Kind = 'event' | 'year' | 'person';

interface Question {
  kind: Kind;
  stop: TourStop;
  /** "1620 · Plymouth": shown above the question. */
  context: string;
  prompt: string;
  /** The event's story, with the answer blanked out. */
  clue: string;
  options: { label: string; correct: boolean }[];
}

/** Share of each kind in a round, where the timeline allows it. */
const MIX: Kind[] = ['event', 'event', 'year', 'person'];
const BLANK = '____';
/** Words too common to give an answer away. */
const COMMON = new Set(
  'the of and in a an to at on for with from by its his her their first great new into is was as or de la le von van der'.split(' ')
);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Blank every distinctive word of `answers` out of `text`. */
function blankWords(text: string, answers: string[]): string {
  let out = text;
  // The whole phrase first ("W. E. B. Du Bois"), then its distinctive words.
  for (const answer of answers) out = out.replace(new RegExp(escapeRe(answer), 'gi'), BLANK);
  for (const answer of answers) {
    for (const word of answer.split(/[^\p{L}\p{N}’'-]+/u)) {
      const w = word.replace(/[’']s$/, '');
      if (w.length < 3 || COMMON.has(w.toLowerCase())) continue;
      out = out.replace(new RegExp(`(?<![\\p{L}])${escapeRe(w)}[\\p{L}’']*`, 'giu'), BLANK);
    }
  }
  return out.replace(new RegExp(`${BLANK}(\\s+${BLANK})+`, 'g'), BLANK);
}

/** Blank the years (and "c. 509 BC" style dates) out of `text`. */
const blankYears = (text: string): string =>
  text.replace(/(c\.\s*)?(?<![\d,.])\b\d{3,4}\b(?![,.]?\d)(\s*(BC|AD|BCE|CE)\b)?/g, BLANK).replace(/\bAD\s+____/g, BLANK);

const $ = (id: string): HTMLElement => document.getElementById(id)!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The question's source: its Wikipedia article, or Wikipedia's go-to-title search. */
function sourceUrl(s: TourStop): string {
  if (s.article) return `https://en.wikipedia.org/wiki/${encodeURIComponent(s.article.replace(/ /g, '_'))}`;
  return `https://en.wikipedia.org/w/index.php?title=Special:Search&go=Go&search=${encodeURIComponent(s.title)}`;
}

const when = (s: TourStop): string => (s.dateLabel?.startsWith('c.') ? s.dateLabel : formatYear(s.year));

export function setupQuiz(tour: Tour, timeline: { id: string; title: string }): void {
  const panel = $('quiz');
  const body = $('quiz-body');
  const kicker = $('quiz-kicker');
  const hearts = $('quiz-lives');

  let questions: Question[] = [];
  let at = 0;
  let lives = LIVES;
  let score = 0;
  let used5050 = false;
  let usedSource = false;
  let answered = false;
  let removed = new Set<number>();
  let open = false;
  /** Called by Enter: Next, or Play again on the results. */
  let onEnter: (() => void) | null = null;

  const bestKey = `timelines-quiz-best:${timeline.id}`;

  function build(): Question[] {
    // One question per distinct event; titles repeated across stops would make twin answers.
    const seen = new Set<string>();
    const pool = tour.allStops.filter((s) => !seen.has(s.title) && seen.add(s.title));
    const picked = shuffle(pool.map((_, i) => i)).slice(0, Math.min(ROUND, pool.length)).sort((a, b) => a - b);
    const kinds = shuffle(picked.map((_, k) => MIX[k % MIX.length]));
    return picked.map((i, k) => make(pool, i, kinds[k]) ?? make(pool, i, 'event')!);
  }

  /** Events nearest in time to pool[i], nearest first. */
  const nearest = (pool: TourStop[], i: number): TourStop[] =>
    pool
      .map((s, j) => ({ s, d: Math.abs(j - i) }))
      .filter(({ d }) => d > 0)
      .sort((a, b) => a.d - b.d)
      .map(({ s }) => s);

  function make(pool: TourStop[], i: number, kind: Kind): Question | null {
    const stop = pool[i];
    const near = nearest(pool, i);
    const place = blankWords(stop.place, [stop.title]);
    const pick3 = (labels: string[]) => shuffle(labels.slice(0, NEAREST)).slice(0, LETTERS.length - 1);
    const options = (right: string, wrong: string[]) =>
      shuffle([{ label: right, correct: true }, ...wrong.map((label) => ({ label, correct: false }))]);

    if (kind === 'event') {
      return {
        kind, stop,
        context: `${when(stop)} · ${place}`,
        prompt: t('Which event is this?'),
        clue: blankWords(stop.story, [stop.title]),
        options: options(stop.title, pick3(near.map((s) => s.title))),
      };
    }
    if (kind === 'year') {
      // In deep time, wrong answers from clearly other times: not 4.563 against 4.562 billion years.
      const deep = stop.year < -1e6;
      const far = (y: number) => !deep || Math.abs(y - stop.year) > Math.abs(stop.year) * 0.01;
      const source = deep ? pool.filter((s) => s !== stop) : near;
      const years = [...new Set(source.map((s) => s.year))]
        .filter((y) => y !== stop.year && formatYear(y) !== formatYear(stop.year) && far(y))
        .sort((a, b) => Math.abs(a - stop.year) - Math.abs(b - stop.year));
      if (years.length < 3) return null;
      return {
        kind, stop,
        context: `${stop.title} · ${stop.place}`,
        prompt: t('When did this happen?'),
        clue: blankYears(stop.story),
        options: options(formatYear(stop.year), pick3(years.map(formatYear))),
      };
    }
    // Who: someone the story names (the blank in "____ fled slavery"), or,
    // when it names nobody, someone in power or at work at the time.
    const people = stop.people ?? [];
    if (!people.length) return null;
    const text = `${stop.title} ${stop.story}`;
    const surname = (name: string) =>
      name.split(/\s+/).filter((w) => w.length > 2 && !/^(Jr|Sr|II|III|IV)\.?$/.test(w)).pop() ?? name;
    const named = people.filter((p) => new RegExp(`(?<![\\p{L}])${escapeRe(surname(p.name))}(?![\\p{L}])`, 'u').test(text));
    // The prefix may come translated ("In power:" in the page's language): read it as the English.
    const raw = (stop.peoplePrefix ?? 'By').replace(/:$/, '');
    const prefix = raw === t('By').replace(/:$/, '') ? 'By' : raw === t('In power:').replace(/:$/, '') ? 'In power' : raw;
    // Wrong answers: people of the same timeline who were NOT about at the time,
    // so "who was in power?" has one right answer.
    const about = (p: { from?: number; to?: number }) =>
      prefix !== 'By' && p.from != null && p.from <= stop.year && stop.year <= (p.to ?? Infinity);
    const names = new Set(people.map((p) => p.name));
    const others = [...new Map(near.flatMap((s) => s.people ?? []).map((p) => [p.name, p])).values()]
      .filter((p) => !names.has(p.name) && !about(p))
      .map((p) => p.name);
    if (others.length < 3) return null;
    if (named.length) {
      const right = named[Math.floor(Math.random() * named.length)];
      return {
        kind, stop,
        context: `${when(stop)} · ${blankWords(stop.title, [right.name])}`,
        prompt: t('Who was it?'),
        clue: blankWords(stop.story, [right.name]),
        options: options(right.name, pick3(others)),
      };
    }
    // Unnamed in the story: only the questions with one clear answer - who made
    // a discovery, or who held power. "Who was active?" is too loose to ask.
    if (prefix !== 'By' && prefix !== 'In power') return null;
    const right = people[Math.floor(Math.random() * people.length)];
    const prompt = prefix === 'By' ? t('Who was behind it?') : t('Which of these leaders was in power at the time?');
    return {
      kind, stop,
      context: `${when(stop)} · ${stop.title}`,
      prompt,
      clue: stop.story,
      options: options(right.name, pick3(others)),
    };
  }

  function renderLives(): void {
    hearts.replaceChildren();
    hearts.setAttribute('aria-label', t('{n} of {total} lives left', { n: lives, total: LIVES }));
    for (let i = 0; i < LIVES; i++) hearts.append(el('span', i < lives ? 'heart' : 'heart is-lost', i < lives ? '♥' : '♡'));
  }

  function start(source: string): void {
    questions = build();
    if (questions.length < LETTERS.length) return;
    at = 0;
    lives = LIVES;
    score = 0;
    used5050 = false;
    usedSource = false;
    open = true;
    document.body.classList.add('quiz-mode');
    panel.hidden = false;
    track('quiz_start', { source, questions: questions.length });
    ask();
  }

  function quit(how: string): void {
    if (!open) return;
    track('quiz_quit', { at_question: at + 1, score, lives, how });
    close();
  }

  function close(): void {
    tour.cancelTravel();
    open = false;
    onEnter = null;
    panel.hidden = true;
    document.body.classList.remove('quiz-mode');
  }

  function ask(): void {
    const q = questions[at];
    answered = false;
    removed = new Set();
    kicker.textContent = t('Question {n} of {total}', { n: at + 1, total: questions.length });
    renderLives();
    renderQuestion();
    void tour.travel(q.stop);
  }

  function renderQuestion(chosen = -1): void {
    const q = questions[at];
    body.replaceChildren();
    body.append(el('p', 'quiz-context', q.context), el('p', 'quiz-q', q.prompt));
    if (q.clue) body.append(el('blockquote', 'quiz-clue', q.clue));

    const list = el('ol', 'quiz-options');
    q.options.forEach((o, k) => {
      const li = el('li');
      const b = el('button', 'quiz-option');
      b.type = 'button';
      b.append(el('span', 'quiz-letter', LETTERS[k]), el('span', 'quiz-answer', o.label));
      if (removed.has(k)) {
        b.disabled = true;
        b.classList.add('is-removed');
      }
      if (answered) {
        b.disabled = true;
        if (o.correct) b.classList.add('is-right');
        else if (k === chosen) b.classList.add('is-wrong');
      }
      b.addEventListener('click', () => choose(k));
      li.append(b);
      list.append(li);
    });
    body.append(list);

    if (!answered) {
      const helps = el('div', 'quiz-helps');
      const fifty = el('button', 'quiz-help', '50:50');
      fifty.type = 'button';
      fifty.disabled = used5050;
      fifty.title = used5050 ? t('Already used this game') : t('Remove two wrong answers (once a game)');
      fifty.addEventListener('click', help5050);
      const source = el('button', 'quiz-help', t('Look it up on Wikipedia'));
      source.type = 'button';
      source.disabled = usedSource;
      source.title = usedSource ? t('Already used this game') : t('Open the source article in a new tab (once a game)');
      source.addEventListener('click', helpSource);
      helps.append(fifty, source);
      body.append(helps);
    }
  }

  function help5050(): void {
    if (used5050 || answered) return;
    used5050 = true;
    const q = questions[at];
    const wrong = q.options.map((o, k) => (o.correct ? -1 : k)).filter((k) => k >= 0);
    removed = new Set(shuffle(wrong).slice(0, 2));
    track('quiz_help', { help: '50_50', question: at + 1, stop_title: q.stop.title });
    renderQuestion();
  }

  function helpSource(): void {
    if (usedSource || answered) return;
    usedSource = true;
    const q = questions[at];
    track('quiz_help', { help: 'wikipedia', question: at + 1, stop_title: q.stop.title });
    window.open(sourceUrl(q.stop), '_blank', 'noopener');
    renderQuestion();
  }

  function choose(k: number): void {
    if (answered || removed.has(k)) return;
    answered = true;
    const q = questions[at];
    const right = q.options[k].correct;
    if (right) score++;
    else lives--;
    track('quiz_answer', { question: at + 1, kind: q.kind, correct: right, stop_title: q.stop.title, lives });
    renderLives();
    renderQuestion(k);

    const reveal = el('div', 'quiz-reveal');
    reveal.append(
      el(
        'p',
        right ? 'quiz-verdict is-right' : 'quiz-verdict is-wrong',
        right
          ? t('Correct!')
          : lives > 0
            ? t('Not quite - it was {answer}.', { answer: q.options.find((o) => o.correct)!.label })
            : t('Out of lives - it was {answer}.', { answer: q.options.find((o) => o.correct)!.label })
      )
    );
    const card = el('div', q.stop.image ? 'quiz-story' : 'quiz-story no-image');
    if (q.stop.image) {
      const img = el('img');
      img.src = q.stop.image;
      img.alt = q.stop.title;
      card.append(img);
    }
    const text = el('div');
    text.append(el('h3', '', q.stop.title), el('p', 'quiz-place', `${when(q.stop)} · ${q.stop.place}`), el('p', '', q.stop.story));
    if (q.stop.image && q.stop.credit.artist) {
      text.append(el('p', 'quiz-credit', t('Image: {artist} · {license}', { artist: q.stop.credit.artist, license: q.stop.credit.license })));
    }
    card.append(text);
    reveal.append(card);

    const last = lives <= 0 || at + 1 >= questions.length;
    const next = el('button', 'quiz-option quiz-continue', last ? t('See your score') : t('Next question'));
    next.type = 'button';
    onEnter = () => (last ? finish() : (at++, ask()));
    next.addEventListener('click', () => onEnter?.());
    reveal.append(next);
    body.append(reveal);
    next.focus({ preventScroll: true });
    reveal.scrollIntoView({ block: 'nearest' });
  }

  function finish(): void {
    const done = lives > 0;
    const before = Number(localStorage.getItem(bestKey) ?? 0);
    const best = Math.max(score, before);
    const isBest = score > before;
    localStorage.setItem(bestKey, String(best));
    track('quiz_end', { score, questions: questions.length, lives, completed: done, used_5050: used5050, used_wikipedia: usedSource });

    kicker.textContent = done ? t('Round complete') : t('Game over');
    renderLives();
    body.replaceChildren();
    const result = el('div', 'quiz-result');
    result.append(
      el('p', 'quiz-score', `${score} / ${questions.length}`),
      el(
        'p',
        'quiz-q',
        done
          ? lives === 1
            ? t('You finished {title} with 1 life left.', { title: timeline.title })
            : t('You finished {title} with {n} lives left.', { title: timeline.title, n: lives })
          : t('You ran out of lives on question {n}.', { n: at + 1 })
      ),
      el('p', 'quiz-place', isBest ? t('A new best score for this timeline!') : t('Your best: {best} / {total}', { best, total: questions.length }))
    );
    const actions = el('div', 'quiz-actions');
    const again = el('button', 'play-btn quiz-next', t('Play again'));
    again.type = 'button';
    again.addEventListener('click', () => start('again'));
    const back = el('button', 'play-btn quiz-next', t('Back to the timeline'));
    back.type = 'button';
    back.addEventListener('click', () => {
      track('quiz_back', { score });
      close();
    });
    const brag = el('button', 'play-btn quiz-next', t('Share your score'));
    brag.type = 'button';
    brag.addEventListener('click', () =>
      void share({
        title: t('{title} quiz · Timelines', { title: timeline.title }),
        text: t('I scored {score}/{total} on the {title} quiz on Timelines. Can you beat it?', { score, total: questions.length, title: timeline.title }),
        url: shareUrl(true),
        content: 'quiz_score',
      })
    );
    actions.append(again, brag, back);
    result.append(actions);
    body.append(result);
    onEnter = () => start('again');
    again.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ wiring
  for (const id of ['quiz-start', 'm-quiz']) {
    document.getElementById(id)?.addEventListener('click', () => start(matchMedia('(max-width: 700px)').matches ? 'mobile_button' : 'button'));
  }
  $('quiz-quit').addEventListener('click', () => quit('button'));
  window.addEventListener('keydown', (e) => {
    if (!open || e.target instanceof HTMLInputElement) return;
    const k = '1234'.indexOf(e.key) >= 0 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase());
    if (k >= 0 && e.key.length === 1 && !answered && questions[at]) {
      e.preventDefault();
      choose(k);
    } else if (e.key === 'Enter' && onEnter && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      onEnter();
    } else if (e.key === 'Escape') {
      quit('escape');
    }
  });

  // A shared link straight into the quiz: /world-war-2/?quiz
  if (new URLSearchParams(location.search).has('quiz')) start('link');
}
