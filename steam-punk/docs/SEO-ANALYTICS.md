# STEAM PUNK (steampunk.wtf): SEO, analytics and operations handbook

How the game gets found, measured and hosted. Modelled on the timelines handbook (`~/Projects/timelines/docs/SEO-ANALYTICS.md`).
Last updated 2026-12-22.

## 0. Basics

- **Repo:** the `steam-punk/` folder of `lazarkov/small-web-projects` (it has no git repo of its own). Vite + TypeScript + three.js.
- **Deploy:** Vercel, with this folder as the project's root directory.
  - `vercel.json` sets the build and the cache headers.
  - Vercel project `steam-punk` (team lazarkovs-projects), root directory `steam-punk`.
  - **Domain:** steampunk.wtf, bought through Vercel on 2026-12-22, so Vercel runs its DNS (`vercel dns ls steampunk.wtf`).
  - **www:** www.steampunk.wtf permanently redirects (308) to https://steampunk.wtf/, the canonical address.
  - **New domains:** a fresh domain can take up to an hour to resolve on networks that looked it up before it existed. The .wtf zone caches "doesn't exist" for 3600 s.
- **Build:** `npm run build` writes `dist/`.
- **Testing:** test the built site with `npx vite preview --port <free port> --strictPort`.

## 1. SEO: how it's built

**Why a text block:** the game draws on a WebGL canvas that crawlers can't read. So `index.html` carries the words: an off-screen `<main class="about">` block that describes the game. Screen readers read it too.

**In `index.html`:**

- **Title:** about 65 characters or fewer.
- **Description:** 160 characters or fewer, because Google cuts longer ones.
- **Canonical link:** `https://steampunk.wtf/`.
- **robots meta:** `max-image-preview:large` and `max-snippet:-1`.
- **Sharing cards:** Open Graph and X cards that use `public/og.jpg` (1200×630, the title screen).
- **Structured data:** `VideoGame` JSON-LD.
- **Google tag:** in `<head>` (see section 3).

**In `public/`:**

- **`sitemap.xml`:** one URL. Bump its `<lastmod>` when the page's text or meta really changes, so the date stays honest.
- **`robots.txt`:** blocks 28 crawlers that bring no visitors.
  - SEO tools: AhrefsBot, SemrushBot, MJ12bot and others.
  - AI-training crawlers: GPTBot, ClaudeBot, CCBot, Google-Extended, Bytespider and others.
  - Search engines and the AI search bots that send people here stay allowed.
- **`llms.txt`:** a plain summary of the game for AI assistants (llmstxt.org). Keep it in step with the game's features.
- **`manifest.webmanifest`:** installs as a fullscreen landscape app with the logo icons.
- **`favicon.png`, `favicon-32.png`, `apple-touch-icon.png`:** the "sp" monogram, rendered by `src/ui/logo.ts`.

**Telling search engines about changes:**

- **IndexNow:** after a deploy that changes the page's text or meta, run `npm run indexnow`. It pings Bing, Yandex and the others.
  - The key is `public/86150cb9346a2677cde4b4ebdbfbe914.txt`. It's public by design.
  - Don't ping for code-only deploys.
- **Google** doesn't use IndexNow. Submit `https://steampunk.wtf/sitemap.xml` once in Search Console, under Sitemaps. That's only possible in the web UI.

**Changing the text:** if you change the title or description, change them in three places: `<title>` and the description meta, the og/twitter tags, and the JSON-LD. Then update `llms.txt` if features changed, bump the sitemap's `lastmod`, deploy, and run `npm run indexnow`.

## 2. Search Console

- **Property:** Domain property `sc-domain:steampunk.wtf`. It covers www and the plain domain.
- **Verification:** verified on 2026-12-22 with a DNS TXT record (`google-site-verification=…`) in Vercel DNS. Keep that record, or Google drops the verification.
- **After verifying:** submit `https://steampunk.wtf/sitemap.xml` under Sitemaps.
- **Google tag:** `<head>` also loads `gtag/js?id=G-MZQGTM8B7K&l=dataLayer`.
  - It allows Analytics-based verification for a URL-prefix property.
  - Firebase finds that tag and reuses it, so nothing is loaded or counted twice.

## 2b. Bing Webmaster Tools

- **Verification:** the `msvalidate.01` meta tag in `index.html` `<head>`. Keep it, or the verification lapses.
- **Sitemap:** submit `https://steampunk.wtf/sitemap.xml` there too.
- **IndexNow:** `npm run indexnow` notifies Bing directly.

## 3. Analytics (GA4 via Firebase)

- **Setup:** GA4 measurement ID `G-MZQGTM8B7K`, Firebase project `timelines-e5e84` (shared with timelines and invaders-of-space, with its own web app). The Firebase config is public by design.
- **Wrapper:** `src/analytics.ts`.
  - **Functions:** `track()`, `setScreen()`, `watchGame()`, `noteTakedown()` and `trackErrors()`.
  - **Loading:** Firebase loads lazily as one `analytics` chunk (`vite.config.ts`). Events tracked before it's ready wait in a queue.
  - **Not sent:** nothing in `npm run dev`. Add `?analytics=debug` to send events to DebugView.
  - **Ad blockers** only switch analytics off.
  - **Never sent:** the fighter's name.
- **Every event carries** `screen`, `level` and `wanted`.
- **`screen` values:**
  - Menus: `loading`, `title`, `create`, `paused`, `over`.
  - In play: `play`, `indoors`, `shop`.
  - Overlays: `map`, `skills`, `inventory`.
- **Events:**

  | Group | Events |
  |---|---|
  | Session | `app_loaded` (`load_ms`, `returning`), `game_start` (`start`: new/continue), `game_pause`, `game_resume`, `quit_to_title`, `progress_reset`, `sound_toggle` |
  | Fighter | `character_create` (looks only), `character_cancel` |
  | Progress | `level_up`, `skill_learn` (`combo_move`), `extra_life`, `high_score` (`rank`) |
  | Run end | `player_down` (`cause` wasted/busted, `stars`, `takedowns`, `kills`), `game_over` (`score`, `play_seconds`, `best_combo`, `takedowns`, `kills`) |
  | Jobs | `job_start`, `job_complete`, `job_fail` (`reason`) |
  | Wanted | `wanted_up` (`stars`), `wanted_escape` (`stars`) |
  | City | `car_enter` / `car_exit` (`car`, `law_car`), `building_enter` / `building_exit` (`seconds`), `district_discover`, `shop_buy` |
  | Weapons and gear | `weapon_get`, `gear_loot` (`quality`, `slot`, `equipped`), `gear_equip`, `gear_unequip`, `gear_scrap` |
  | Map | `overlay_open`, `map_waypoint`, `map_waypoint_reached`, `map_locked_area` |
  | Sharing | `share` (`method`: share_sheet/clipboard, `content_type`: pause/game_over), `share_cancel`, `share_failed`. Shared links carry `utm_source=share&utm_medium=<where>` |
  | Errors | `exception`, `load_error`, `webgl_unavailable`, `webgl_context_lost` / `webgl_context_restored`, `stale_reload` |

- **Where events come from:**
  - **`watchGame`** compares the game's state with the previous frame and covers levels, stars, cars, buildings, overlays, skills, jobs started, weapons, lives, districts, waypoints, deaths and game over.
  - **The other events** are sent where they happen: in `main.ts`, `missions.ts`, `shops.ts`, `gear.ts`, `progress.ts` and `worldmap.ts`.
- **Custom dimensions** were registered 2026-12-22 as event-scoped dimensions in GA property `properties/566235562`. They have data only from that date.
  - **Registered:** `screen`, `level`, `wanted`, `stars`, `cause`, `job_kind`, `reason`, `start`, `quality`, `slot`, `skill`, `car`, `building`, `district`, `weapon`.
  - **Shared limit:** the property is shared with timelines and earth-invaders. Event-scoped custom dimensions there are capped at 50 in total, and 19 are in use.
  - **Display names** can only contain letters, numbers, underscores and spaces.
  - **API access:** registering them through the Admin API needs the `analytics.edit` scope in the local gcloud login. See the timelines handbook, section 4.
- **Stale deploys:** after a deploy, an open tab can ask for code files that no longer exist. `main.ts` reloads once (`stale_reload`), with a sessionStorage guard against loops.

## 4. Vercel: hosting, cost and requests

- **Free-tier limits** are shared with timelines: 1M edge requests and 100 GB transfer a month. See the timelines handbook for usage commands (`vercel billing usage --group-by project`).
- **Requests per page view:** about 10.
  - The page, one JavaScript file and one CSS file.
  - The 2.2 MB map file (`data/shibuya.json`).
  - The font, the icons.
  - The analytics chunk and the Google tag.
- **Cache headers (`vercel.json`):**
  - Hashed assets: 1 year, immutable.
  - `data/`: 1 day, plus 7 days stale-while-revalidate.
  - Fonts: 30 days.
  - Icons, share image and manifest: 7 days.
- **Map data URL:** carries `?v=<build id>` (`src/versioned.ts`, `__BUILD_ID__` in `vite.config.ts`), so a deploy still gets a fresh copy.

## 5. Rules

- **No real people or brands:** no actor names, no real brand logos on screen. Presets are styled after film archetypes, not people.
- **Privacy:** credentials stay local, and personal data (the fighter's name, the user's details) is never sent to outside services.
