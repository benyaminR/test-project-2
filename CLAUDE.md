# Plate

A calorie tracker for iPhone. npm workspaces on Node 22 (`.nvmrc`), strict TypeScript everywhere.

| Folder | What it is | Built with |
| --- | --- | --- |
| `apps/mobile` | The app, iPhone only | Expo with Expo Router |
| `apps/api` | The backend | Fastify started with `tsx`, SQLite through `better-sqlite3` |
| `packages/shared` (`@plate/shared`) | Every request and response schema, and pure logic both sides use | zod |

## Commands

Run from the repo root.

- `npm ci`: install from `package-lock.json`.
- `npm run gate`: typecheck, then ESLint, then the tests, over every workspace. Must be green before you finish.
- `npm run typecheck` / `npm run lint` / `npm test`: one step of the gate.
- `npm test -w apps/api` (or `-w apps/mobile`, `-w packages/shared`): one workspace's tests.
- `npm run dev -w apps/api`: the backend on `PORT` (default 3000), reloading on change.
- `npm run seed -w apps/api`: reset the database at `DATABASE_PATH` and create the test accounts of `.project-flow/test-setup.md`, through the routes (`src/seed.ts`).
- `cd apps/mobile && npx expo start`: the app. It calls the backend at `EXPO_PUBLIC_API_URL` (default `http://localhost:3000`).
- Add an Expo package with `cd apps/mobile && npx expo install <package>`, never plain `npm install`, so versions fit the SDK.

## Configuration

The backend reads a git-ignored `.env` at the repo root; `.env.example` names every key without its value.

- `USDA_API_KEY`: the USDA FoodData Central key. Only the backend ever reads it.
- `PORT`: default 3000.
- `DATABASE_PATH`: default `apps/api/data/app.db` (relative to the repo root); `:memory:` for an in-memory database.

## Conventions

- **Shared schemas**: every request and response body is a zod schema in `packages/shared/src`, exported from its `index.ts`. The backend answers with it and the app parses with it; never redeclare a shape on one side.
- **Backend dependencies are passed in**: `buildApp({ database, usdaClient })` in `apps/api/src/app.ts` builds the app; only `src/server.ts` reads the environment and creates the real ones.
- **Where tests go**:
  - Backend: `apps/api/test/`, through the routes with Fastify's `inject()`, an `openDatabase(":memory:")` database and a fake USDA client (Vitest).
  - App: `apps/mobile/test/`, through the screens with `renderRouter` from `expo-router/testing-library` and a fake `fetch` (Jest with `jest-expo`). **Never put a test in `apps/mobile/app/`**: every file there is a route. Non-route code goes in `apps/mobile/src/`.
  - Shared: `packages/shared/test/`, the schemas and pure logic (Vitest).
- **No test needs the network, a secret or Docker, or depends on the time of day**: fake `fetch` and the USDA client, pass dates in or fake the clock.
- Never take a check out of `npm run gate`, or make one weaker, to get it green.
- React is pinned to one version through `overrides` in the root `package.json`; keep it equal to the `react` version Expo installs, or hooks break with two copies of React.
