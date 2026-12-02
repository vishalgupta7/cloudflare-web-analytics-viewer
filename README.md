# Cloudflare Web Analytics Viewer

Pulls your Cloudflare Web Analytics (RUM) data into a local SQLite database on
a schedule, so it isn't limited to whatever window Cloudflare's own dashboard
shows you, and displays it with the same breakdowns: pageviews/visits over
time, top countries, top pages, top referrers, device types, and (if your
site's data has it) browsers/OS.

Single Node.js codebase: `api/` (Express + SQLite + the Cloudflare sync job)
and `ui/` (React + Recharts dashboard), served together behind nginx in one
container, same layout style as `therapy-docker` but with no git submodules —
everything lives directly in this repo.

Two views: a **Dashboard** for day-to-day monitoring, and a **Reports** page
(Audience overview, Geography with a world map, Traffic sources, Pages) meant
for picking a report type, a date range, and taking a screenshot of it —
similar to how an exported GA4 report reads as separate pages.

### Why not Google Analytics?

Cloudflare Web Analytics works from the server-side edge and a lightweight
beacon script with **no cookies and no persistent visitor IDs** — a
fundamentally different data model than GA's, which relies on client-side
cookies/local storage to stitch together sessions and devices. That's also
why GA (along with other cookie- and session-replay-based tools like Meta
Pixel, Hotjar, and FullStory) has been a repeated target of California CIPA
("wiretapping") lawsuits in recent years, while cookie-less analytics
generally haven't been.

To be clear: that's a property of **Cloudflare's** analytics, not something
this project adds — and whether a given site needs to care about CIPA, or
whether any specific analytics setup satisfies it, is a legal question for
your own counsel, not a claim this README makes. What this project does is
remove the main practical reason people stick with GA despite that exposure:
Cloudflare's own dashboard only shows a short, non-exportable window, while
this gives you history, custom date ranges, and report-style pages.

### Screenshots

Dashboard, with the pageviews/visits metric toggle:

![Dashboard](docs/screenshots/dashboard.png)

Reports — Audience overview, Geography, Traffic sources, and Pages:

![Audience overview report](docs/screenshots/report-audience.png)
![Geography report](docs/screenshots/report-geography.png)
![Traffic sources report](docs/screenshots/report-sources.png)
![Pages report](docs/screenshots/report-pages.png)

(Shown with synthetic sample data, not a real site's traffic.)

### Attribution

`ui/public/world-map.svg` and `ui/public/country-names.json` are from
[raphaellepuschitz/SVG-World-Map](https://github.com/raphaellepuschitz/SVG-World-Map)
(MIT License, Copyright (c) Raphael Lepuschitz).

## 1. Get your Cloudflare credentials

You need three values for `.env`:

1. **`CF_API_TOKEN`** — Cloudflare dashboard → click your profile icon (top
   right) → **My Profile** → **API Tokens** → **Create Token** → **Create
   Custom Token** → under Permissions add `Account` / `Account Analytics` /
   `Read` → scope it to your account → **Continue to summary** → **Create
   Token**. Copy it immediately, it's shown once.

2. **`CF_ACCOUNT_ID`** — Cloudflare dashboard → open any site, or go to
   **Workers & Pages** → the Account ID is shown in the right-hand sidebar (or
   in the URL: `dash.cloudflare.com/<account-id>/...`).

3. **`CF_SITE_TAG`** — Cloudflare dashboard → **Analytics & Logs** → **Web
   Analytics** → find your site in the list → **Manage Site** (gear/kebab
   menu on the site's row) → it shows the JS beacon snippet, e.g.:
   ```html
   <script defer src='https://static.cloudflareinsights.com/beacon.min.js'
     data-cf-beacon='{"token": "THIS_IS_YOUR_SITE_TAG"}'></script>
   ```
   Copy the `token` value — that's `CF_SITE_TAG`.

Copy `.env.sample` to `.env` and fill these in.

```bash
cp .env.sample .env
```

### A note on retention

Cloudflare's dashboard UI defaults to showing a short window, but per
Cloudflare's own docs the GraphQL Analytics API can actually be queried back
**up to 6 months**. The catch: Cloudflare keeps **unsampled** data for only
**7 days**; anything older is already aggregated down to roughly **10%** of
original volume by Cloudflare itself before you ever query it. So:

- Running the sync regularly (the built-in hourly cron) captures full-fidelity
  data going forward.
- The first backfill (default 180 days, `BACKFILL_DAYS` in `.env`) will pull
  whatever Cloudflare still has for the past — full fidelity for the last ~7
  days, ~10%-sampled estimates beyond that.

## 2. Run it

```bash
docker compose up --build
```

Open http://localhost:8080. The first sync kicks off automatically a few
seconds after boot (backfilling `BACKFILL_DAYS`), and then re-syncs on the
`SYNC_CRON` schedule (default: hourly). You can also hit "Sync now" in the UI.

### Protecting it with a password (optional)

The dashboard has no login by default. If you're exposing it beyond your own
machine (a VPS, a shared network), set both of these in `.env` first:

```bash
AUTH_USER=someuser
AUTH_PASSWORD=some-strong-password
```

That puts HTTP Basic Auth in front of the whole app — the UI and the API,
in both Docker (enforced at the nginx layer) and local dev (enforced in the
Express API directly). `/api/health` stays open without credentials so
Docker's healthcheck keeps working. Leave both blank (the default) to keep
it open, which is fine on localhost.

## 3. Local development (without Docker)

```bash
npm install
cp .env.sample .env   # fill in CF_* values
npm run dev:api        # starts the API on :3210, runs the cron sync
npm run dev:ui          # starts Vite on :5173, proxies /api to :3210
```

Run a one-off sync without starting the server:

```bash
npm run sync --workspace api
```

## How the data maps to Cloudflare's dashboard

| Cloudflare dashboard panel | Where it comes from here |
|---|---|
| Pageviews / visits chart | `pageview_groups`, summed per day/hour |
| Countries | `country_name` dimension |
| Top pages | `request_path` dimension |
| Referrers | `referer_host` dimension |
| Hosts | `request_host` dimension |
| Device type (desktop/mobile/tablet) | `device_type` dimension |
| Browsers / Operating systems | `userAgentBrowser` / `userAgentOS` dimensions |
| Browser versions / OS versions | `browserVersion` / `osVersion` dimensions, combined with the browser/OS name (e.g. "Chrome 153") |
| Browser engines (Blink/WebKit/Gecko) | `browserEngine` dimension |
| Navigation types (navigate/back-forward/reload/restore) | `navigationType` dimension |

All of the above were confirmed field-by-field via live GraphQL schema
introspection against Cloudflare's API (not guessed from docs), and tested
against a real account before shipping. They're still requested as one group
and the sync falls back to the core dimensions only if Cloudflare ever
rejects one of them, so a future schema change can't break the sync — it'll
just show "not available" for those panels instead.

Because these extra dimensions were added after the first version of this
project, any data synced before that point won't have them (you'll see a
`Chrome` row with no version sitting next to `Chrome 153`, etc.) — that's
expected, not a bug; it just means older history predates the finer-grained
breakdown.

Data comes from Cloudflare's GraphQL Analytics API, dataset
`rumPageloadEventsAdaptiveGroups`, filtered by your site's `siteTag`. Note
this dataset is itself **adaptive/sampled** by Cloudflare (roughly 1-in-10
requests for anything beyond the 7-day unsampled window) — the numbers here
will track Cloudflare's own dashboard but won't be pixel-perfect to the exact
integer, same as Cloudflare's own sampled views.

## Project structure

```
.
├── api/                  # Express API + SQLite + Cloudflare sync job
│   ├── src/
│   │   ├── index.js          # server entrypoint
│   │   ├── db.js              # SQLite connection + migrations
│   │   ├── migrations/        # schema
│   │   ├── cloudflareClient.js # GraphQL client for Cloudflare's RUM dataset
│   │   ├── sync.js             # windowed backfill/incremental sync
│   │   ├── cron.js             # scheduled sync trigger
│   │   └── routes/analytics.js # REST endpoints the UI calls
│   └── data/              # SQLite file lives here (gitignored, volume-mounted)
├── ui/                   # React + Recharts dashboard
│   └── src/
├── nginx/nginx.conf      # serves ui/dist, proxies /api to the node process
├── scripts/start.js      # runs api + nginx together in one container
├── Dockerfile
├── docker-compose.yml
└── .env.sample
```

## Rate limits / limits worth knowing

- Cloudflare's GraphQL Analytics API caps a single query at 5000 rows and
  roughly 300 queries per 5 minutes — the sync job windows requests and backs
  off automatically to stay under both.

## Limitations

- **Single site per deployment.** One `.env` = one `CF_SITE_TAG`. Tracking
  multiple sites means running multiple copies (separate `DB_DIR`/`PORT`).
- **Auth is Basic Auth, opt-in.** Set `AUTH_USER`/`AUTH_PASSWORD` in `.env`
  before exposing this beyond localhost — see "Protecting it with a
  password" below. Left blank, there's no login at all.
- **Browser engine/version, OS version, and navigation-type dimensions were
  confirmed by introspecting Cloudflare's live GraphQL schema**, not from
  published documentation. They're requested as one group and the sync falls
  back gracefully to the core dimensions if Cloudflare ever changes this, but
  it's not a contractually stable API surface.
- **SQLite, single writer.** Fine for one site's traffic; not built for high
  write concurrency or multi-instance deployments.
- **No automated tests or CI.** This was built and manually verified against
  one real Cloudflare account; treat it as a working personal tool rather
  than a hardened package.

## License

MIT — see [LICENSE](LICENSE). The bundled `ui/public/world-map.svg` and
`ui/public/country-names.json` are separately MIT-licensed (see Attribution
above); their original copyright notice applies to those two files.
