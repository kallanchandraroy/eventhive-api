# EventHive API

Event & ticket booking backend: community events, seat-count inventory, and role-based event organization.

- **Live deployment:** https://eventhive-api.onrender.com  <!-- TODO: replace with your URL -->
- **GitHub repository:** https://github.com/yourusername/eventhive-api  <!-- TODO -->
- **Interview video:** https://drive.google.com/...  <!-- TODO: add your public link -->

## Tech stack

Node.js 22+ · TypeScript (strict) · Express 5 · PostgreSQL via native `pg` (Pool, raw parameterized SQL, no ORM) · bcrypt · jsonwebtoken · Zod

## Architecture

Feature-based modules with a layered flow: **route → controller → service → repository**.

```
src/
├── app.ts / server.ts
├── config/        env.ts, db.ts (Pool + withTransaction), schema.ts (DDL)
├── middleware/    auth (authenticate / authorize), validate (Zod), error (centralized)
├── types/         UserRole / AuthUser, Express Request augmentation (req.user)
├── utils/         AppError, response helper, shared validators
└── modules/
    ├── auth/      route, controller, service, repository, schema
    ├── event/
    └── booking/
```

Design notes:

- **Parameterized SQL everywhere** (`$1, $2, ...`). The only dynamically built SQL is the `SET` list of `PATCH /events/:id`, whose column names come from a hard-coded whitelist; every value is a parameter.
- **No overselling.** Booking, cancelling, updating and deleting an event run in a transaction that locks the event row (`SELECT ... FOR UPDATE`). Lock order is always event → booking, so flows cannot deadlock. Verified with 15 parallel bookings on a 5-seat event: exactly 5 succeed.
- **Exact money.** Prices are `NUMERIC(10,2)`; `total_price` is computed by PostgreSQL (`ROUND(price * tickets, 2)`), and decimals come back as strings (`"1500.00"`) as the spec requires.
- **DB-level integrity.** `CHECK`, `UNIQUE`, `NOT NULL` and FK constraints (e.g. `0 <= available_seats <= total_seats`, role/status enums, `ON DELETE CASCADE` from bookings to events).
- **Centralized errors.** Every layer throws `AppError`; one 4-argument middleware formats responses. Stack traces and raw SQL errors are never exposed.
- **Schema is created automatically** at start-up (`CREATE TABLE IF NOT EXISTS`), so there is no separate migration step.

## Setup

```bash
npm install
cp .env.example .env        # then fill in the values
npm run dev                 # tsx watch, http://localhost:5000
```

Production:

```bash
npm run build
npm start
```

Other scripts: `npm run typecheck`.

### Environment variables (`.env.example`)

```
PORT=5000
DATABASE_URL=postgresql://user:password@host:5432/eventhive?sslmode=require
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRES_IN=7d
```

### Deployment (Render + Neon/Supabase/Aiven)

1. Create a PostgreSQL database and copy its connection string into `DATABASE_URL`.
2. Create a Render **Web Service** from the repo: build command `npm install && npm run build`, start command `npm start`.
3. Set the four environment variables above. Tables are created on first boot.

## Conventions

- Base path: `/api/v1`. Request bodies use `snake_case`.
- Protected endpoints accept `Authorization: Bearer <JWT>` **or** `Authorization: <JWT>`. JWT payload: `{ "id": <user id>, "role": "<role>" }`.
- Success: `{ "success": true, "message": "...", "data": ... }`
- Error: `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }` (`errors` appears on validation failures).
- Check order on `:id` endpoints: 401 (token) → 403 (role) → 400 (validation) → 404 (not found) → 403 (ownership).

## Endpoints

| # | Method | Path | Access |
|---|--------|------|--------|
| 1 | POST | `/api/v1/auth/signup` | Public |
| 2 | POST | `/api/v1/auth/login` | Public |
| 3 | POST | `/api/v1/events` | Organizer |
| 4 | GET | `/api/v1/events?search=` | Public |
| 5 | GET | `/api/v1/events/:id` | Public |
| 6 | PATCH | `/api/v1/events/:id` | Organizer (owner) |
| 7 | DELETE | `/api/v1/events/:id` | Organizer (owner) |
| 8 | POST | `/api/v1/bookings` | Any authenticated user |
| 9 | GET | `/api/v1/bookings` | Any authenticated user |
| 10 | PATCH | `/api/v1/bookings/:id/cancel` | Booking owner |

### 1. `POST /api/v1/auth/signup`

Body: `name`, `email`, `password` (min 6 chars), optional `role` (`attendee` | `organizer`, default `attendee`).

```json
{ "name": "Sarah Connor", "email": "sarah@eventhive.com", "password": "securePassword123", "role": "organizer" }
```

`201` → `data`: `{ id, name, email, role, created_at, updated_at }`. Errors: `400` validation, `409` email already registered.

### 2. `POST /api/v1/auth/login`

Body: `{ "email", "password" }`. `200` → `data`: `{ token, user: { id, name, email, role } }`. Errors: `400` validation, `401` invalid email or password (same message for both).

### 3. `POST /api/v1/events`

Body: `title`, `description`, `category`, `date` (ISO 8601), `location`, `total_seats` (integer > 0), `price` (>= 0, max 2 decimals).
`organizer_id` is taken from the token; `available_seats` starts equal to `total_seats`.
`201` → event object. Errors: `400`, `401`, `403` (not an organizer).

### 4. `GET /api/v1/events`

Optional `search`: case-insensitive partial match (`ILIKE`) on title or description. Newest first. `200` → array of events (`[]` when empty).

### 5. `GET /api/v1/events/:id`

`200` → event object plus `organizer: { id, name, email }`. Errors: `400` invalid id, `404`.

### 6. `PATCH /api/v1/events/:id`

Any subset of `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (at least one). Only supplied fields change.
When `total_seats` is sent: `available_seats = new_total_seats - confirmed_tickets_sold`; if negative → `400`. Price changes only affect future bookings.
Errors: `400`, `401`, `403` (not the owner), `404`.

### 7. `DELETE /api/v1/events/:id`

`200` → `data: null`. `400` if the event has any `confirmed` booking; remaining `cancelled` bookings are removed by cascade. Errors: `401`, `403`, `404`.

### 8. `POST /api/v1/bookings`

Body: `{ "event_id": 1, "tickets_booked": 2 }`. Rules, in order: event exists (`404`) → caller is not the event's organizer (`403`) → event date not passed (`400`) → enough seats (`400`). Then `total_price = price * tickets_booked`, seats are decremented, booking is created as `confirmed`.
`201` → `{ id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at }`.

### 9. `GET /api/v1/bookings`

Caller's own bookings, newest first. `200` → `[{ id, event: { id, title, date, location }, tickets_booked, total_price, status, created_at }]`.

### 10. `PATCH /api/v1/bookings/:id/cancel`

Rules, in order: booking exists (`404`) → belongs to caller (`403`) → not already cancelled (`409`) → event not started (`400`). Sets status `cancelled` and returns the tickets to `available_seats`. `200` → booking object. Invalid id → `400`.

## Interview video

Questions answered: _(fill in two)_ — link at the top of this README.
