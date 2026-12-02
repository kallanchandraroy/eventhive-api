# EventHive API — Postman Test Documentation

## Quick Start (Import into Postman)

1. Start the API server (`npm run dev` or `npm.cmd run dev`) so it listens on `http://localhost:5000`.
2. Open **Postman** → click **Import** → select `postman/EventHive-API.postman_collection.json`.
3. Click the **EventHive API** collection → **Variables** tab to confirm `baseUrl` is `http://localhost:5000` (or change it to your deployed Render URL).
4. Run requests in order (or click **Run collection** in Postman):
   - **Login Organizer** automatically saves `{{organizerToken}}`
   - **Login Attendee** automatically saves `{{attendeeToken}}`
   - **Create Event** automatically saves `{{eventId}}`
   - **Book Tickets** automatically saves `{{bookingId}}`

---

## Common Conventions

- **Base URL:** `http://localhost:5000/api/v1`
- **Headers:**
  - `Content-Type: application/json` (for `POST` / `PATCH`)
  - `Authorization: Bearer <JWT>` (or `Authorization: <JWT>`) for protected endpoints
- **Success Response Shape:**
  ```json
  { "success": true, "message": "...", "data": {} }
  ```
- **Error Response Shape:**
  ```json
  {
    "success": false,
    "message": "...",
    "errors": [{ "field": "...", "message": "..." }]
  }
  ```

---

## Endpoint Test Cases

### 0. Health Check
- **Method & URL:** `GET {{baseUrl}}/`
- **Auth:** None
- **Expected:** `200 OK`
  ```json
  { "success": true, "message": "EventHive API is running", "data": null }
  ```

---

### 1. Auth

#### 1.1 Signup Organizer
- **Method & URL:** `POST {{baseUrl}}/api/v1/auth/signup`
- **Body (JSON):**
  ```json
  {
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "password": "securePassword123",
    "role": "organizer"
  }
  ```
- **Expected:** `201 Created` (`data` contains `id, name, email, role, created_at, updated_at`; password is never returned)
- **Error cases:**
  - `400` invalid email, missing field, or password `< 6` chars
  - `409` email already registered

#### 1.2 Signup Attendee
- **Method & URL:** `POST {{baseUrl}}/api/v1/auth/signup`
- **Body (JSON):**
  ```json
  {
    "name": "John Doe",
    "email": "john@eventhive.com",
    "password": "securePassword123"
  }
  ```
- **Expected:** `201 Created` (`role` defaults to `"attendee"`)

#### 1.3 Login
- **Method & URL:** `POST {{baseUrl}}/api/v1/auth/login`
- **Body (JSON):**
  ```json
  {
    "email": "sarah@eventhive.com",
    "password": "securePassword123"
  }
  ```
- **Expected:** `200 OK`
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "token": "<jwt>",
      "user": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com", "role": "organizer" }
    }
  }
  ```
- **Error cases:** `400` missing fields, `401` invalid email or password

---

### 2. Events

#### 2.1 Create Event (Organizer Only)
- **Method & URL:** `POST {{baseUrl}}/api/v1/events`
- **Header:** `Authorization: Bearer {{organizerToken}}`
- **Body (JSON):**
  ```json
  {
    "title": "Dhaka Tech Summit 2027",
    "description": "Annual developer conference covering Node.js, PostgreSQL, and cloud architecture.",
    "category": "Technology",
    "date": "2027-06-15T10:00:00.000Z",
    "location": "BICC, Dhaka",
    "total_seats": 50,
    "price": 750
  }
  ```
- **Expected:** `201 Created` (`available_seats` = `50`, `price` = `"750.00"`)
- **Error cases:** `401` missing/invalid token, `403` attendee token, `400` invalid fields (`total_seats <= 0`, `price < 0`, more than 2 decimal places, invalid ISO date)

#### 2.2 List / Search Events (Public)
- **Method & URL:**
  - All events: `GET {{baseUrl}}/api/v1/events`
  - Search: `GET {{baseUrl}}/api/v1/events?search=tech`
- **Expected:** `200 OK` (array of events, newest first)

#### 2.3 Get Single Event (Public)
- **Method & URL:** `GET {{baseUrl}}/api/v1/events/{{eventId}}`
- **Expected:** `200 OK` (event object including `organizer: { id, name, email }`)
- **Error cases:** `400` non-positive integer ID (e.g. `/events/abc`), `404` event not found

#### 2.4 Update Event (Organizer Owner Only)
- **Method & URL:** `PATCH {{baseUrl}}/api/v1/events/{{eventId}}`
- **Header:** `Authorization: Bearer {{organizerToken}}`
- **Body (JSON):** *(any subset of updatable fields, at least one)*
  ```json
  {
    "price": 800,
    "total_seats": 60
  }
  ```
- **Expected:** `200 OK` (`available_seats = new_total_seats - confirmed_tickets_sold`)
- **Error cases:** `400` empty body or `total_seats` lower than tickets already sold, `401` unauthenticated, `403` not organizer or not owner, `404` not found

#### 2.5 Delete Event (Organizer Owner Only)
- **Method & URL:** `DELETE {{baseUrl}}/api/v1/events/{{eventId}}`
- **Header:** `Authorization: Bearer {{organizerToken}}`
- **Expected:** `200 OK` (`data: null`)
- **Error cases:** `400` event has `confirmed` bookings, `401` unauthenticated, `403` not organizer or not owner, `404` not found

---

### 3. Bookings

#### 3.1 Book Tickets (Any Authenticated User Except Event Organizer)
- **Method & URL:** `POST {{baseUrl}}/api/v1/bookings`
- **Header:** `Authorization: Bearer {{attendeeToken}}`
- **Body (JSON):**
  ```json
  {
    "event_id": 1,
    "tickets_booked": 2
  }
  ```
- **Expected:** `201 Created` (`status: "confirmed"`, `total_price: "1600.00"`, event `available_seats` decremented by `2`)
- **Error cases:**
  - `401` missing/invalid token
  - `404` event not found
  - `403` organizer trying to book their own event
  - `400` event date already passed or insufficient available seats

#### 3.2 List My Bookings (Authenticated)
- **Method & URL:** `GET {{baseUrl}}/api/v1/bookings`
- **Header:** `Authorization: Bearer {{attendeeToken}}`
- **Expected:** `200 OK` (array of caller's bookings, newest first, each with nested `event: { id, title, date, location }`)

#### 3.3 Cancel Booking (Booking Owner Only)
- **Method & URL:** `PATCH {{baseUrl}}/api/v1/bookings/{{bookingId}}/cancel`
- **Header:** `Authorization: Bearer {{attendeeToken}}`
- **Expected:** `200 OK` (`status: "cancelled"`, `tickets_booked` returned to event `available_seats`)
- **Error cases:**
  - `400` invalid booking ID or event already started
  - `401` missing/invalid token
  - `403` booking belongs to another user
  - `404` booking not found
  - `409` booking already cancelled
