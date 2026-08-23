# ScamCheck

A tool for checking whether a job/internship offer shows signs of being a scam.
Paste in the offer text, and Gemini analyzes it for a risk score, warning flags
(with the exact matched phrase and why it's a red flag), suspicious links, and
concrete next-step guidance — in English, Hindi, Tamil, Telugu, or Bengali.

## Project layout

```
backend/    Express API — calls Gemini, stores history in memory, generates share links
frontend/   Vite + React app — form, results, mascot, history, lightweight login
```

## Features

- Risk score, level, and **AI confidence** in the verdict
- Warning flags with matched text, reason, and a **severity** tag (critical/moderate/minor)
- **Domain reputation check** — suspicious links are looked up via free RDAP registry
  data to show how recently the domain was registered (very new domains are a
  common scam signal)
- **"What a genuine offer usually has"** comparison against this one
- **Simple / Detailed** explanation style toggle
- History, share links, and a **Trends dashboard** (most common flags, checks by
  source, average score) aggregated from your own history
- **Follow-up chat** — ask a specific question about any result and get an
  answer grounded in that offer's text

## Running it

Requires **Node 18+** (the backend uses the built-in `fetch` for domain lookups).

**Backend**

```
cd backend
npm install
cp .env.example .env   # then paste your Gemini API key into .env
npm start
```

Runs on http://localhost:5000.

**Frontend** (in a separate terminal)

```
cd frontend
npm install
npm run dev
```

Runs on http://localhost:3000, talking to the backend at `http://localhost:5000`
(see `API_BASE` in `src/App.jsx` if you need to point it elsewhere).

## Notes

- Login is name/email only — no password, no real auth. It's there to
  personalize history, not to secure anything.
- History and shared reports are stored in memory on the backend, so they
  reset whenever the server restarts. Swap in a real DB before deploying.
- Image upload (screenshot submission) is the one contract feature not yet
  built — it's last on the priority list in CONTRACT.md and would need a
  Gemini vision call plus a file input on the frontend.

## Deploying to Google Cloud Run

Both `backend/` and `frontend/` include a `Dockerfile`, so each deploys as
its own Cloud Run service.

**One-time setup**

```
gcloud init
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com
```

**1. Deploy the backend**

```
cd backend
gcloud run deploy scamcheck-backend --source . --region asia-south1 --allow-unauthenticated --set-env-vars GEMINI_API_KEY=your_actual_key_here
```

Copy the printed Service URL (e.g. `https://scamcheck-backend-xxxxx-el.a.run.app`).

**2. Point the frontend at it**

In `frontend/src/App.jsx`, update:

```js
const API_BASE = "https://scamcheck-backend-xxxxx-el.a.run.app";
```

**3. Deploy the frontend**

```
cd ../frontend
gcloud run deploy scamcheck-frontend --source . --region asia-south1 --allow-unauthenticated
```

The printed URL is your live app.

**Redeploying after changes** — just rerun the matching `gcloud run deploy`
command from that folder; it rebuilds and redeploys automatically.

Notes:
- `--allow-unauthenticated` is required on both so the frontend can call the
  backend publicly and so you (or judges) can open the app in a browser.
- Never commit your `GEMINI_API_KEY` — it's passed via `--set-env-vars` at
  deploy time, not stored in code.
- Cold starts are normal on the free tier; hit the URL once before a live
  demo to warm it up.
