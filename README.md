# Polaris Aviation — Two-Crew Day Planner

A Node.js + Express + MySQL backend and CLI planner for scheduling up to two flight crews across daily legs, replanning on cumulative timetable updates, and validating proposed plans.

## Prerequisites

- Node.js `v18+` (tested on `v24.22.3`)
- MySQL `8.0+` (optional for CLI and unit tests; used by the HTTP API for persisting planning runs)

## Setup

```bash
npm install
cp .env.example .env
```

To initialize the MySQL schema:

```bash
mysql -u root -p < src/db/schema.sql
```

## Run the planner on a JSON file

```bash
node src/cli.js examples/input.json
```

Or via npm / stdin:

```bash
npm run plan -- examples/input.json
cat examples/input.json | node src/cli.js
```

## Run the tests

```bash
npm test
```

## Run the Express + MySQL server

```bash
npm start
```

### API Endpoints

- `GET /health` — Server and MySQL connection health check
- `POST /plans/run` — Accepts `{ legs, proposals, updates }`, computes and validates all snapshots, stores the run in MySQL (when reachable), and returns `{ runId, persisted, plans }`
- `POST /plans/validate` — Standalone validator accepting `{ plan, legs, proposals, expectedSnapshot }`
- `GET /plans/:runId` — Fetches a stored planning run and its plans from MySQL

## Project Structure

- `src/planner/duty.js` — Duty legality rules (`checkDutyLegality`)
- `src/planner/selector.js` — Exact 0/1/2-crew optimal plan selector (`selectBestPlan`)
- `src/planner/validator.js` — Standalone plan validator (`validatePlan`)
- `src/planner/replanner.js` — Cumulative update replanner (`planSchedule`)
- `src/db/` — MySQL pool, schema (`schema.sql`), and transactional repository (`repository.js`)
- `src/routes/plans.js`, `src/app.js`, `src/server.js` — Express server and routes
- `src/cli.js` — JSON CLI runner
- `examples/input.json` — Worked example from the assignment
- `test/` — Automated tests for duty rules, selector, replanner, validator, Express API, and CLI
- `DECISIONS.md` — Written answers (authored directly by the candidate without AI)
