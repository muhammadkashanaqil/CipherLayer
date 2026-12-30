# CipherLayer: status and remaining work (handoff)

Course project (Cryptography, KIET): "CipherLayer: a multi-layer file encryption and cryptography learning platform".
Team of 3. Stack: React + TypeScript + Vite + Tailwind 4 (frontend), FastAPI + Python `cryptography` + NumPy (backend),
Supabase Postgres (optional activity stats), Vercel (frontend) + Render free tier (backend).

## 1. Status against the proposal
| Proposal feature | Status | Where |
|---|---|---|
| File encryption/decryption (PDF, images, docs...) | Done | `backend/app/core`, `/encrypt` page |
| Layer 1 classical ciphers (Vigenere, Playfair, Hill, Autokey, Transposition) from scratch | Done | `backend/app/ciphers` |
| Layer 2 AES-256-GCM, one password (scrypt + HKDF) | Done | `backend/app/core/pipeline.py`, `docs/file-format.md` |
| Customizable cipher sequence | Done | chain builder on `/encrypt` |
| Cipher visualizer, step by step | Done (+ bonus AES-GCM lesson) | `/visualizer` |
| Cryptanalysis Lab (brute force, frequency analysis) | **Backend done. Frontend added in the 6D drop** | `/cryptanalysis` |
| Password-based security | Done | scrypt + strength meter |
| Interactive, educational web UI | Done | Home, Learn, Cipher Lab, Activity |
| Free deployment | **Unverified** (see section 3) | Vercel + Render |
| DB (optional extra) | Done | Supabase schema `cipherlayer`, `/activity` page |

## 2. Done in the last drop (6D)
New `/cryptanalysis` page, `api.lab.*` client methods, charts, Matrix component; backend `main.py` now registers the analysis router
(it was missing, so `/api/analysis/*` returned 404); `requirements.txt` converted from UTF-16 to UTF-8.
The older "Cipher Lab" (`/lab`, round-trip predictions) was intentionally left unchanged.

## 3. Remaining work, in order
### A. Confirm the 6D drop works on your machine (10 min)
`/docs` shows the "cryptanalysis lab" section; `/cryptanalysis` generates ciphertext and all 5 attacks run. Look at dark mode + a narrow window.

### B. Small wiring decisions (optional, 15 min)
- Two labs exist: "Cipher Lab" (round trip) and "Cryptanalysis" (attacks). Decide whether to rename "Cipher Lab" (e.g. "Round-trip Lab") to avoid confusion.
- Home has no card for `/cryptanalysis`; Learn's "Try to break it" buttons link to `/lab?cipher=...`. Point them to `/cryptanalysis?attack=<caesar|vigenere|hill|transposition>` if you want.

### C. Phase 7: deployment (verify or finish)
The repo has `frontend/vercel.json` but no Render config files. `INSTALL.md` mentions Phase 7, so check what is already live.
- Render web service: root dir `backend`; build `pip install -r requirements.txt`; start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`;
  env: `ALLOWED_ORIGINS` = the exact Vercel URL (no trailing slash), `DATABASE_URL` = Supabase **Session pooler** string, `PYTHON_VERSION` (3.12.x).
- Vercel: root dir `frontend`; env `VITE_API_URL` = the Render URL (no trailing slash).
- Verify on the live URLs: `/api/health`, `/api/health/db` (connected true), CORS from the Vercel origin, encrypt then decrypt of a ~5 MB file
  (time it: free Render is slow), refresh on `/encrypt` and `/cryptanalysis` (SPA rewrite), cold-start banner ("Waking up the server").
- Free tiers: Render sleeps after ~15 min idle (first request ~1 min); Supabase pauses idle projects. Warm both before the demo.

### D. Phase 8: quality, docs, demo (the part graders see)
1. `README.md` is currently just a title. Write: overview, features, architecture diagram (frontend, FastAPI, AES layer, Supabase), tech stack,
   local setup, environment variables, deployment steps, live URLs, screenshots, limitations.
2. GitHub Actions `.github/workflows/ci.yml` (none exists): backend `pip install -r requirements.txt && pytest`; frontend `npm ci && npm test && npm run build`.
3. Docs: add `docs/database.md` (schema `cipherlayer`, what is/is not stored), a short API reference, a threat-model/limitations page
   (classical layer adds no proven security; password and file pass through the server over HTTPS; no password recovery; file size not hidden).
4. Demo script (about 5 minutes): encrypt a PDF, show the unreadable `.clyr`, decrypt it, wrong password fails, step through a cipher in the Visualizer,
   break a Vigenere in the Cryptanalysis Lab, explain why AES-GCM is needed.
5. Viva Q&A sheet: why scrypt, why GCM, why layer 1 adds nothing (be honest), Kerckhoffs, how Hill KPA works, how Vigenere key length is found (IC, Kasiski),
   Playfair is lossy by design, mod-26 vs mod-64 design.
6. Final manual QA on the live site (all pages, mobile, dark mode, wrong password, tampered file, empty file, 5 MB file, 6 MB rejected).
7. Cleanup: unused Vite assets (`src/assets/*`, `App.css`), leftover `INSTALL.md` from the AES drop, check `.env` files are not committed (`git ls-files | grep env`).

### E. Optional
Backend `tests/test_db.py`, rate limiting, split `requirements-dev.txt`, Playfair attack in the Lab.

## 4. Gotchas learned (do not repeat)
- `pip freeze > requirements.txt` in PowerShell writes UTF-16: use `pip freeze | Out-File -Encoding utf8 requirements.txt` or write it by hand.
- The analysis router must be registered in `backend/app/main.py`.
- Tests must never use a real database: `backend/tests/conftest.py` blanks `DATABASE_URL`.
- Supabase: use the Session pooler string; tables live in schema `cipherlayer` (never `public`).
- Tailwind 4 arbitrary values use underscores (`grid-cols-[auto_1fr]`).
- Backend limits: 5 MB per file, password 8 to 256 chars, 2 concurrent crypto jobs, scrypt N=2^15.
- Classical ciphers run in two modes: mod 26 (visualizer/lab) and mod 64 (files). Playfair decrypts to the *prepared* text (J to I, filler X).

## 5. Prompt to paste into a new chat
```
I'm finishing a university project called CipherLayer (FastAPI backend, React/TS/Vite/Tailwind frontend, Supabase Postgres,
Vercel + Render free tiers). I'll upload the repo zip. Backend and frontend features are complete, including the Cryptanalysis Lab
at /cryptanalysis. Read docs/REMAINING_WORK.md first.

Please help me with ONLY the remaining work, in this order:
1) Verify/finish deployment (Render + Vercel + Supabase): give me exact steps and any config files needed, and a live checklist.
2) Write a proper README.md and docs (database.md, API reference, threat model/limitations).
3) Add a GitHub Actions CI workflow.
4) Write my 5-minute demo script and a viva Q&A sheet.
5) Final QA checklist and repo cleanup.

Rules: my session limit is small, so do NOT run big test suites or long experiments. Do not change the frontend UI or theme. Give me
changed files as a zip (or exact paste-in files), plus short plain-English steps. I'm not an expert in deployment, so explain simply.
```
