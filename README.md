# ScamCheck — Opportunity Verification

**🔗 Live Demo:** [hs-2026-051-code-ninjas.vercel.app](https://hs-2026-051-code-ninjas.vercel.app)

**Team:** Code Ninjas — Harini, Hemamalini, Dharanya, Dharshini, Huzaina Devi

---

## Problem Statement

Students receive internship and job opportunities through WhatsApp, email, and
social media — but often struggle to identify suspicious offers before it's
too late. ScamCheck analyzes submitted opportunity details and generates a
risk score with clear, understandable warning indicators, so students can
verify an offer before sharing personal information or making any payment.

## What It Does

Paste in the text of any offer you received — on WhatsApp, over email, or
through a social media DM — and ScamCheck uses Google Gemini to analyze it
and return:

- A **risk score** (0–100), risk level (Low / Medium / High), and the AI's
  **confidence** in that verdict
- **Warning flags**, each with the exact matched phrase, why it's a red flag,
  and a severity tag (critical / moderate / minor)
- A **domain reputation check** — any suspicious links in the offer are
  looked up via free RDAP registry data to show how recently the domain was
  registered (very new domains are a common scam signal)
- A **"what a genuine offer usually has"** comparison against this one
- Results in **English, Hindi, Tamil, Telugu, or Bengali**
- A **Simple / Detailed** explanation toggle
- **History**, shareable report links, and a **Trends dashboard** (most
  common flags, checks broken down by source, average score)
- A **follow-up chat** to ask specific questions grounded in that offer's
  exact text

## Project Layout

```
backend/    Express API — calls Gemini, stores history in memory, generates share links
frontend/   Vite + React app — form, results, mascot, history, lightweight login
```

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, custom CSS |
| Backend | Node.js 18+, Express.js |
| AI | Google Gemini (`gemini-3.6-flash`) |
| Domain check | RDAP (free public registry lookup, no API key) |
| Data storage | In-memory (resets on server restart — no DB yet) |
| Frontend hosting | Vercel |
| Backend hosting | Render (Docker) |

## System Architecture

```
User (Browser)
     │
     ▼
React + Vite Frontend  ───────►  Express API Backend  ───────►  Google Gemini
    (Vercel)                        (Render)                    (AI analysis)
                                        │
                                        ▼
                              RDAP Registry Lookup
                          (checks domain age of links
                             found in the offer text)
```

The frontend sends the pasted offer text (plus source, language, and
explanation-style preferences) to the backend's `/api/analyze` endpoint. The
backend calls Gemini for the risk analysis and, if the offer contains a link,
separately queries RDAP for that domain's registration age. Both results are
combined into a single JSON response sent back to the frontend.

## Source Channels

The offer form includes a **Source** field — `WhatsApp`, `Email`, `Instagram`,
`LinkedIn`, or `Other` — so every check is tagged by where the student
actually received the opportunity. This is also reflected in the Trends
dashboard as "checks by source."

## What This Build Includes (Scope)

**In scope:**
- Text-based offer analysis via Gemini
- Risk score, level, and AI confidence
- Severity-tagged warning flags with reasons
- Domain reputation check via RDAP
- Genuine-offer comparison guidance
- Multilingual results (5 languages)
- History, share links, trends dashboard
- Follow-up chat grounded in the offer text
- Lightweight name/email login (no password — used only to personalize history)

**Out of scope (for now):**
- Screenshot / image upload analysis (would need a Gemini vision call plus a
  file input on the frontend)
- Persistent database — history and shared reports currently reset whenever
  the backend restarts
- Real authentication — no password, no session security
- Rate limiting or abuse protection on the API
- Automated tests / CI pipeline
- Payment or premium-tier features

## Running It Locally

Requires **Node 18+** (the backend uses the built-in `fetch` for domain
lookups).

**Backend**

```bash
cd backend
npm install
cp .env.example .env   # then paste your Gemini API key into .env
npm start
```

Runs on `http://localhost:5000`.

**Frontend** (in a separate terminal)

```bash
cd frontend
npm install
npm run dev
```

Runs on `http://localhost:3000`, talking to the backend at
`http://localhost:5000` (see `API_BASE` in `src/App.jsx` if you need to point
it elsewhere).

## How It Was Built and Deployed

1. **Built** the backend (Express + Gemini + RDAP) and frontend (Vite + React)
   locally, tested end-to-end against `localhost`.
2. **Pushed** the full project to GitHub:
   `mharchan2006/HS2026-051-Code_Ninjas`.
3. **Deployed the backend on Render** as a Docker-based Web Service:
   - Root Directory: `backend`
   - Language: Docker (uses `backend/Dockerfile`)
   - Branch: `main`
   - Environment variable: `GEMINI_API_KEY`
   - Render builds the image and exposes it on a public `.onrender.com` URL.
4. **Pointed the frontend at the backend** by updating `API_BASE` in
   `frontend/src/App.jsx` to the Render URL, then committed and pushed.
5. **Deployed the frontend on Vercel**:
   - Root Directory: `frontend`
   - Framework Preset: Vite (auto-detected)
   - Build Command: `npm run build` (default)
   - Output Directory: `dist` (default)
   - No environment variables needed — `API_BASE` is hardcoded in the built
     frontend.
6. **Verified** the live app end-to-end by pasting sample high-risk and
   low-risk offer text and confirming the risk analysis, flags, and domain
   check all returned correctly.

### Redeploying After Changes

Both platforms auto-redeploy on every push to `main`:
- **Render** rebuilds the backend's Docker image.
- **Vercel** rebuilds the frontend's static site.

If `API_BASE` in `App.jsx` changes, it must be committed and pushed — Vercel
bakes that value into the build at build time, so it won't pick up runtime
changes.

### Notes on Deployment

- Render's free tier spins down when idle — the first request after
  inactivity can take 30–50 seconds (cold start). Hit the backend URL once
  before a live demo to warm it up.
- CORS is fully open on the backend (`app.use(cors())`), so the frontend can
  call it from any domain, including the Vercel URL, without extra config.
- Never commit the `GEMINI_API_KEY` — it's set as an environment variable on
  Render, not stored in code.

## Notes

- Login is name/email only — no password, no real auth. It exists to
  personalize history, not to secure anything.
- History and shared reports are stored in memory on the backend, so they
  reset whenever the server restarts. A real database would be needed before
  this goes beyond a demo.