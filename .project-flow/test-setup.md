# Test setup

How a tester starts the calorie tracker on this Mac and walks its test paths on an iOS simulator.
Everything runs locally: the backend is on this Mac (`localhost`), never on the internet and never production.

## Git-ignored files to copy from the developer's checkout

- `.env` at the repo root. It holds `USDA_API_KEY` (a USDA FoodData Central key), `PORT` and `DATABASE_PATH`.
  If the developer's checkout has no `.env`, copy `.env.example` to `.env` and set `USDA_API_KEY=DEMO_KEY`
  (the public api.data.gov demo key; it works, with a low rate limit).

## Install

    npm ci

## Test data

Reset the local database and create the test accounts and their data (run before the backend, or with it stopped):

    npm run seed -w apps/api

It creates, in the database at `DATABASE_PATH` (default `apps/api/data/app.db`):

- **tester@example.com / testpass123**: profile female, 30, 165 cm, 60 kg, moderate activity, keep, metric
  (goals 2046 kcal, protein 108 g, carbs 276 g, fat 57 g, none overridden). Log for today: Breakfast Oats 80 g,
  Lunch Chicken breast 150 g (seeded at 380 and 160 kcal per 100 g: 544 kcal together), and a few entries on each of the 6 days before today.
  Dates are taken from the Mac's local date when the seed runs.
- **spare@example.com / sparepass123**: a profile and no log entries; used for changing the password and deleting the account.

Run the seed again to bring everything back to this state.

## Backend

    npm run dev -w apps/api

It stays in the foreground and listens on http://localhost:3000. For the "food search not available" path,
start it instead with an invalid key: `USDA_API_KEY=invalid-key npm run dev -w apps/api`.

Ready when this succeeds:

    curl -sf http://localhost:3000/health

## The app

The app reads `EXPO_PUBLIC_API_URL`, by default `http://localhost:3000`, which the iOS simulator reaches as-is.
Release build for the simulator:

    cd apps/mobile && npx expo prebuild --platform ios && xcodebuild -workspace ios/*.xcworkspace -scheme <the app scheme> -configuration Release -sdk iphonesimulator -derivedDataPath build

The bundle id is `ios.bundleIdentifier` in `apps/mobile/app.json`.

## Test logins

- tester@example.com / testpass123
- spare@example.com / sparepass123
- New accounts for the sign-up path: any unused email, such as new1@example.com.
