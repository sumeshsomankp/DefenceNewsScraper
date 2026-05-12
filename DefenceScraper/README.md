# DefenceScraper

A defence news aggregator. A Python scraper collects articles from reputable sources on a configurable schedule and stores them in a database. A static frontend displays them with pagination and source filtering.

**Stack:** Python + GitHub Actions (scraper) · Supabase PostgreSQL (database) · Cloudflare Pages (frontend)  
**Cost:** ~$0/month on free tiers

---

## Setup (one-time)

### 1. Supabase — create the database

1. Create a free project at [supabase.com](https://supabase.com)
2. Open **SQL Editor** and run the contents of [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql)
3. From **Project Settings → API**, note:
   - **Project URL** (e.g. `https://xxxx.supabase.co`)
   - **anon / public key** (for the frontend)
   - **service_role key** (for the scraper — keep this secret)

### 2. Frontend — add your Supabase credentials

Edit [`frontend/app.js`](frontend/app.js) and replace the two placeholders at the top:

```js
const SUPABASE_URL    = "https://YOUR_PROJECT_REF.supabase.co";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
```

The anon key is **safe to commit** — it is read-only by design, enforced by the RLS policy in the migration.

### 3. Cloudflare Pages — deploy the frontend

1. Push this repo to GitHub
2. In [Cloudflare Pages](https://pages.cloudflare.com), create a new project pointing at this repo
3. Set **Build output directory** to `frontend`
4. No build command needed (pure static)

### 4. GitHub Actions — configure scraper secrets

In your GitHub repo go to **Settings → Secrets and variables → Actions** and add:

| Secret name | Value |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase service_role key |

The scraper will run automatically on the configured schedule.  
You can also trigger it manually from the **Actions** tab → **Scrape Defence News** → **Run workflow**.

---

## Configuring sources

Edit [`scraper/config/sources.yaml`](scraper/config/sources.yaml).

To **disable** a source, set `enabled: false`.  
To **add** a source, append a new block:

```yaml
- name: My Source
  rss_url: https://example.com/feed
  enabled: true
```

Most news sites publish an RSS feed at `/feed`, `/rss`, or `/feed.xml`. Check the site's footer or look for the RSS icon in your browser.

## Changing the scrape schedule

Edit the `cron` expression in [`.github/workflows/scrape.yml`](.github/workflows/scrape.yml).  
Use [crontab.guru](https://crontab.guru) to build the expression you want.

Default: every 6 hours (`0 */6 * * *`).

---

## Local development

```bash
cd scraper
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Create a .env file (never commit this)
echo "SUPABASE_URL=https://xxxx.supabase.co" > .env
echo "SUPABASE_SERVICE_ROLE_KEY=your_service_role_key" >> .env

# Load env vars and run
export $(cat .env | xargs) && python main.py
```

For the frontend, open `frontend/index.html` directly in a browser (make sure `SUPABASE_URL` and `SUPABASE_ANON_KEY` are filled in `app.js` first).

---

## Project structure

```
DefenceScraper/
├── .github/workflows/scrape.yml     ← cron schedule (edit to change frequency)
├── scraper/
│   ├── config/sources.yaml          ← add/remove news sources here
│   ├── scrapers/rss.py              ← RSS feed fetcher & parser
│   ├── db/client.py                 ← Supabase write client
│   ├── main.py                      ← scraper entry point
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js                       ← set SUPABASE_URL and SUPABASE_ANON_KEY here
├── supabase/migrations/001_init.sql ← run once in Supabase SQL editor
└── .gitignore
```
