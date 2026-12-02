Step By Step Build Guide Copy
EventHive API — Full Starter-to-Finish Build Guide

Use this step-by-step blueprint to create a new Node.js + TypeScript + Express 5 + PostgreSQL (pg) API repository from scratch, following the exact architecture and progressive Git commit history of eventhive-api.

Prerequisites
Node.js 22+ & npm
Supabase account (PostgreSQL database) — plus optional local PostgreSQL for local dev
Git, a GitHub account, and a Vercel account
Step 1 — Initialize Project, Dependencies & Git (Commit 1)

Create the folder, initialize Git and npm, install dependencies, and approve native install scripts (bcrypt & esbuild).

bash
mkdir eventhive-api
cd eventhive-api
git init -b main
npm init -y

Install runtime dependencies:

bash
npm install express pg bcrypt jsonwebtoken zod dotenv

Install dev dependencies:

bash
npm install -D typescript tsx @types/node @types/express @types/pg @types/bcrypt @types/jsonwebtoken

Approve native install scripts (prevents npm warn allow-scripts on npm 11+):

bash
npm approve-scripts bcrypt esbuild

Create the starter config files:

.gitignore — ignores node_modules, dist, .env
.env.example — template for PORT, DATABASE_URL, JWT_SECRET, JWT_EXPIRES_IN
tsconfig.json — strict TypeScript (target: ES2022, module: nodenext, rootDir: src, outDir: dist)
package.json — add scripts:
json
"scripts": {
  "dev": "tsx watch src/server.ts",
  "build": "tsc",
  "start": "node dist/server.js",
  "typecheck": "tsc --noEmit"
}

Create your local .env (never committed):

bash
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL and a strong JWT_SECRET

Commit 1 (577af58):

bash
git add .gitignore .env.example package.json package-lock.json tsconfig.json
git commit -m "chore: initialize TypeScript Express project with dependencies and config"
Step 2 — Environment, Database Pool & Schema DDL (Commit 2)

Create src/config/:

src/config/env.ts — loads dotenv/config and validates required env vars (DATABASE_URL, JWT_SECRET, PORT, JWT_EXPIRES_IN).
src/config/schema.ts — idempotent CREATE TABLE IF NOT EXISTS DDL for users, events, and bookings with CHECK, UNIQUE, FK, ON DELETE CASCADE, and 4 performance indexes.
src/config/db.ts — exports pool (pg.Pool), Queryable interface, withTransaction() (BEGIN / COMMIT / ROLLBACK + client.release()), and initDb().

TIP

Ensure the target database (eventhive) exists in PostgreSQL before starting the server (CREATE DATABASE eventhive;). initDb() automatically creates all tables and indexes on boot.

Commit 2 (a4d62a7):

bash
git add src/config/env.ts src/config/db.ts src/config/schema.ts
git commit -m "feat(config): add environment loader, PostgreSQL pool, and database schema"
Step 3 — Core Types, Error Class & Utilities (Commit 3)

Create src/types/ and src/utils/:

src/types/index.ts — UserRole ('attendee' | 'organizer') and AuthUser ({ id, role }).
src/types/express.d.ts — Express Request augmentation adding req.user?: AuthUser.
src/utils/AppError.ts — custom error class carrying statusCode and optional errors[] field details.
src/utils/response.ts — standard { success: true, message, data } response helper.
src/utils/validators.ts — shared positive integer ID parser (parsePositiveIntId) and helpers.

Commit 3 (f41c430):

bash
git add src/types/index.ts src/types/express.d.ts src/utils/AppError.ts src/utils/response.ts src/utils/validators.ts
git commit -m "feat(core): add shared types, AppError, response helpers, and validators"
Step 4 — Express Middleware Layer (Commit 4)

Create src/middleware/:

src/middleware/auth.middleware.ts — authenticate (verifies Authorization: Bearer <token> or raw <token>, sets req.user) and authorize(...roles) (RBAC check returning 403).
src/middleware/validate.middleware.ts — Zod request body validation middleware returning 400 with formatted errors[].
src/middleware/error.middleware.ts — centralized 4-argument error handler mapping AppError, JSON syntax errors, and PostgreSQL error codes without leaking stack traces.

Commit 4 (a9928b3):

bash
git add src/middleware/auth.middleware.ts src/middleware/validate.middleware.ts src/middleware/error.middleware.ts
git commit -m "feat(middleware): add JWT auth, role authorization, Zod validation, and error handling"
Step 5 & 6 — Auth Module (Commits 5–6)

Build bottom-up: schema + repository first, then service + controller + routes.

Commit 5 (96e00ab) — Data & Validation Layer
src/modules/auth/auth.schema.ts — Zod schemas for signup and login.
src/modules/auth/auth.repository.ts — parameterized SQL queries to find/create users.
bash
git add src/modules/auth/auth.schema.ts src/modules/auth/auth.repository.ts
git commit -m "feat(auth): implement user validation schemas and SQL repository"
Commit 6 (7849102) — Business Logic & Routes
src/modules/auth/auth.service.ts — bcrypt password hashing/verification, duplicate email 409, JWT signing.
src/modules/auth/auth.controller.ts — signup (201) and login (200) handlers.
src/modules/auth/auth.routes.ts — POST /signup, POST /login.
bash
git add src/modules/auth/auth.service.ts src/modules/auth/auth.controller.ts src/modules/auth/auth.routes.ts
git commit -m "feat(auth): implement signup and login service, controller, and routes"
Step 7 & 8 — Event Module (Commits 7–8)
Commit 7 (39af63c) — Data & Validation Layer
src/modules/event/event.schema.ts — Zod schemas for creating and partially updating events.
src/modules/event/event.repository.ts — parameterized SQL for create, list (with ILIKE search), findById (joining organizer), findByIdForUpdate (FOR UPDATE row lock), whitelisted PATCH update, and delete.
bash
git add src/modules/event/event.schema.ts src/modules/event/event.repository.ts
git commit -m "feat(event): implement event validation schemas and parameterized SQL repository"
Commit 8 (9eda183) — Business Logic & Routes
src/modules/event/event.service.ts — organizer ownership checks, seat recalculation inside a transaction on PATCH, blocking DELETE if confirmed bookings exist.
src/modules/event/event.controller.ts — CRUD handlers.
src/modules/event/event.routes.ts — POST /, GET /, GET /:id, PATCH /:id, DELETE /:id.
bash
git add src/modules/event/event.service.ts src/modules/event/event.controller.ts src/modules/event/event.routes.ts
git commit -m "feat(event): implement event CRUD service, controller, and organizer-protected routes"
Step 9 & 10 — Booking Module (Commits 9–10)
Commit 9 (8647a25) — Data & Validation Layer
src/modules/booking/booking.schema.ts — Zod schema for { event_id, tickets_booked }.
src/modules/booking/booking.repository.ts — transactional queries for booking creation (ROUND(price * tickets, 2)), listing attendee bookings, locking, and cancelling.
bash
git add src/modules/booking/booking.schema.ts src/modules/booking/booking.repository.ts
git commit -m "feat(booking): implement booking validation schemas and transactional SQL repository"
Commit 10 (01f6944) — Atomic Booking & Cancellation
src/modules/booking/booking.service.ts — prevents overselling via SELECT ... FOR UPDATE (consistent lock order: event → booking), blocks self-booking, past events, and double-cancellation, and restores seats on cancel.
src/modules/booking/booking.controller.ts — booking handlers.
src/modules/booking/booking.routes.ts — POST /, GET /, PATCH /:id/cancel.
bash
git add src/modules/booking/booking.service.ts src/modules/booking/booking.controller.ts src/modules/booking/booking.routes.ts
git commit -m "feat(booking): implement atomic seat booking and cancellation endpoints"
Step 11 — Express App & Server Bootstrap (Commit 11)
src/app.ts — mounts express.json(), /api/v1/auth, /api/v1/events, /api/v1/bookings, 404 fallback, and centralized error middleware.
src/server.ts — calls await initDb(), starts listening on env.PORT, and handles SIGINT/SIGTERM graceful shutdown (pool.end()).

Commit 11 (625e8a2):

bash
git add src/app.ts src/server.ts
git commit -m "feat(server): wire Express application, v1 API routes, and graceful shutdown"
Step 12 & 13 — Documentation, Architecture Diagram & Postman Suite (Commits 12–13)
README.md — setup, architecture, conventions, endpoint docs, deployment links.
docs/EventHive-System-Architecture.drawio — system architecture diagram.
postman/EventHive-API.postman_collection.json & postman/POSTMAN_TEST_GUIDE.md — full API test collection and guide.
note.md — technical explanation notes (JWT, SQL injection prevention, RBAC, pg.Pool, centralized error handling).

Commit 12 (3a03700):

bash
git add README.md docs/EventHive-System-Architecture.drawio postman/EventHive-API.postman_collection.json postman/POSTMAN_TEST_GUIDE.md
git commit -m "docs: add README, system architecture diagram, and Postman test collection"

Commit 13 (897b2f7):

bash
git add note.md
git commit -m "feat(docs): add comprehensive notes on JWT authentication, SQL injection prevention, centralized error handling, and database connection pooling"
Step 14 — Configure tsup + Vercel + Supabase (Commit 14)
1. Install tsup & Update package.json
bash
npm i tsup

Ensure package.json scripts include:

json
"scripts": {
  "start": "node dist/server.js",
  "dev": "tsx watch ./src/server.ts",
  "build": "tsup",
  "typecheck": "tsc --noEmit"
}
2. Create tsup.config.ts

Bundles src/server.ts into dist/server.js (CJS) and dist/server.mjs (ESM) with the createRequire banner for ESM:

ts
import { defineConfig } from "tsup";
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm", "cjs"],
  target: "esnext",
  outDir: "dist",
  clean: true,
  bundle: true,
  splitting: false,
  sourcemap: true,
  banner({ format }) {
    if (format === "esm") {
      return {
        js: `import { createRequire } from 'module'; const require = createRequire(import.meta.url);`,
      };
    }
    return {};
  },
});
3. Update tsconfig.json

Ensure "include": ["src/**/*"] and "exclude": [] are set.

4. Update src/config/db.ts & src/server.ts for Supabase + Vercel
src/config/db.ts: enables SSL ({ rejectUnauthorized: false }) and max: 5 when DATABASE_URL points to Supabase / sslmode=require, and exports ensureDbInitialized() so schema init runs once per cold start.
src/server.ts: only runs app.listen() when !process.env.VERCEL, and exports default async function handler(req, res) for @vercel/node.
5. Create vercel.json & .vercelignore

vercel.json:

json
{
  "version": 2,
  "builds": [
    {
      "src": "dist/server.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "dist/server.js"
    }
  ]
}

.vercelignore (ensures dist/server.js is uploaded to Vercel even though dist is in .gitignore):

node_modules
.env
.git
note.md

Commit 14 (bcd6f8e):

bash
git add package.json package-lock.json tsconfig.json tsup.config.ts vercel.json .vercelignore src/config/db.ts src/server.ts
git commit -m "chore(deploy): configure tsup bundler, Vercel deployment, and Supabase SSL pool"
Step 15 — Set Up Supabase, Verify Locally, Push & Deploy to Vercel
1. Set Up PostgreSQL Database on Supabase
Go to https://supabase.com/dashboard → New Project.
Click Connect → Connection String → URI → switch Method to Session pooler (port 5432, host aws-*-<region>.pooler.supabase.com, username postgres.<project-ref>).
Why Session pooler? Supabase's Direct host (db.<project-ref>.supabase.co) is IPv6-only and throws ENOTFOUND on IPv4 networks and Vercel serverless functions.
Replace [YOUR-PASSWORD] with your DB password and URL-encode any special characters (@ → %40, # → %23, % → %25):
postgresql://postgres.<project-ref>:<ENCODED_PASSWORD>@aws-1-<region>.pooler.supabase.com:5432/postgres
Paste it into .env as the only uncommented DATABASE_URL= line (dotenv keeps the first uncommented match).

CAUTION

Never commit .env to Git! Always keep .env in .gitignore and only commit .env.example with placeholder values. If .env is ever pushed to a public repo, immediately remove it from Git tracking (git rm --cached .env) and rotate your Supabase DB password and JWT_SECRET.

2. Verify TypeScript, tsup Build & Local Server
bash
npm run typecheck
npm run build

Run either dev mode or production build locally (do not chain npm run dev && npm start, since dev watches indefinitely):

bash
npm run dev      # development (tsx watch)
# OR
npm start        # production (node dist/server.js)

On first boot, initDb() connects to Supabase and creates users, events, and bookings automatically.

3. Push to GitHub
bash
git remote add origin https://github.com/<your-username>/<new-repo-name>.git
git push -u origin main
4. Deploy Backend with Vercel CLI
bash
npm i -g vercel
vercel login
npm run build
vercel --prod

Add your environment variables in Vercel Dashboard → Project Settings → Environment Variables (or via vercel env add):

DATABASE_URL → your Supabase Session Pooler URI (exact working value from .env)
JWT_SECRET → a long random secret string
JWT_EXPIRES_IN → 7d

Then redeploy (vercel --prod) and test GET https://<your-project>.vercel.app/ and GET https://<your-project>.vercel.app/api/v1/events in an incognito window.

Common Supabase / Vercel Pitfalls
Error	Cause	Fix
ENOTFOUND 123456 (or part of password)	Unencoded @ or # in DATABASE_URL password	URL-encode special chars (@ → %40, # → %23, % → %25)
ENOTFOUND db.<ref>.supabase.co	Using Direct IPv6 host on IPv4/Vercel	Switch to Session pooler (aws-*-<region>.pooler.supabase.com:5432)
password authentication failed	Wrong password or double/under-encoded %	Copy the exact Session pooler URI from Supabase Connect modal
dist/server.js missing on Vercel	.gitignore hides dist from CLI upload