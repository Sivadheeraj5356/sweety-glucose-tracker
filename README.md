# Sweety - Blood Glucose Tracker

A small web app where a patient records up to 4 blood glucose readings a day and views daily, month-to-date and previous-month reports.

Stack: Node.js + Express API, PostgreSQL, React (Vite) frontend.

## Screenshots

| | |
|---|---|
| ![Readings](docs/screenshots/02-readings-today.png) | ![Reports](docs/screenshots/09-reports.png) |
| ![Max 4 per day](docs/screenshots/03-error-max-4-per-day.png) | ![Duplicate slot](docs/screenshots/04-error-duplicate-slot.png) |

More are in [docs/screenshots](docs/screenshots): login, value required, value range, future date, empty report state.

## Features

Required:

- Sign up and log in. Passwords are hashed with bcrypt (the `bcryptjs` implementation) and never stored in plain text. Sessions use a JWT.
- Each user only sees their own readings.
- Add, view, edit and delete readings (date, time slot, value in mg/dl). Slots: Morning (fasting), After breakfast, After lunch, After dinner.
- Validation with clear messages in the UI, checked in the browser and again on the API:
  - `Please enter a glucose value.`
  - `Value must be between 40 and 600 mg/dl.`
  - `You already have an After lunch reading for this date.`
  - `You can add only 4 readings per day.`
  - `Date cannot be in the future.`
- Reports with highest, lowest, average (1 decimal) and count, plus a friendly empty state:
  - Daily: the selected date, with each reading and its slot
  - Month-to-date: the 1st of the selected date's month up to the selected date
  - Monthly: the whole month before the selected date's month

Bonus:

- Pagination on `GET /api/readings` (`?page=1&limit=20`)
- Line chart of the month (Recharts)
- `docker-compose.yml` that starts PostgreSQL
- Frontend tests with React Testing Library for the reading form

## Project layout

```
server/   Express API, schema.sql, seed script, tests
client/   React app (Vite), component tests
docs/     screenshots
```

## Install

Requires Node.js 20+ and PostgreSQL 14+ (or Docker).

```bash
git clone <this repo>
cd sweety
cd server && npm install && cd ..
cd client && npm install && cd ..
```

## Set up the database

Option A, Docker:

```bash
docker compose up -d
```

Option B, a local PostgreSQL: create a user and database, then put the connection string in `server/.env`.

```bash
createuser sweety --pwprompt
createdb sweety --owner sweety
```

Option C, no Docker and no system PostgreSQL: `cd server && npm run dev:db` starts an embedded PostgreSQL on port 5432 with the same credentials as `.env.example`. Leave it running in its own terminal.

Then create the config file and tables:

```bash
cd server
cp .env.example .env
npm run migrate
npm run seed
```

`npm run seed` creates a demo user with about 70 days of sample readings:

- email `demo@sweety.app`
- password `demo1234`

## Run

Server (http://localhost:4000):

```bash
cd server
npm start
```

Client (http://localhost:5173, proxies `/api` to the server):

```bash
cd client
npm run dev
```

## Run the tests

```bash
cd server && npm test
cd client && npm test
```

The server tests start a throwaway embedded PostgreSQL, so no database setup is needed. To use your own database instead, set `TEST_DATABASE_URL` to an empty database.

## Environment variables

See `server/.env.example`.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to sign login tokens |
| `PORT` | API port, default 4000 |
| `CLIENT_ORIGIN` | Allowed CORS origin for the client |
| `APP_TIMEZONE` | Time zone used to decide what "today" is, default `Asia/Kolkata` |

## API

All routes except register and login need `Authorization: Bearer <token>`.

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` |
| POST | `/api/auth/login` | `{ email, password }` |
| GET | `/api/auth/me` | current user |
| GET | `/api/readings` | `?page=&limit=&date=` |
| POST | `/api/readings` | `{ date, slot, value }` |
| PUT | `/api/readings/:id` | same body |
| DELETE | `/api/readings/:id` | |
| GET | `/api/reports/daily` | `?date=YYYY-MM-DD` (defaults to today) |
| GET | `/api/reports/month-to-date` | `?date=` |
| GET | `/api/reports/monthly` | `?date=`, the previous month |
| GET | `/api/reports/series` | `?date=`, per-day points for the chart |

Slot keys: `morning`, `after_breakfast`, `after_lunch`, `after_dinner`.

## Notes

Assumptions:

- "Today" is decided in `APP_TIMEZONE` on the server and in the browser's local time on the client. The date picker blocks future dates, and the API rejects them too.
- "Monthly" is the whole calendar month before the month of the selected date (selected 15 Oct 2026 gives 1 Sep to 30 Sep 2026), as in the brief's table.
- A value that is not a whole number (for example 99.5 or text) gets the same range message as an out-of-range number.
- When a day already has 4 readings, the "only 4 readings per day" message wins over the "slot already used" message, since every slot is taken.
- Editing a reading to a slot already used on that day is rejected with the duplicate-slot message.
- Reports average over the individual readings in the range, not over the daily averages.
- Passwords need at least 8 characters. Emails are stored lowercase.

With more time:

- Refresh tokens and a logout that revokes the token server-side
- Rate limiting on login
- API integration tests for the client with a mocked server, and end-to-end tests
- Doctor role, Redis caching of reports, and a BullMQ reminder job (bonus items I skipped)
- A production build served by Express and a Dockerfile for the app
