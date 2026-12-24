# Glossary

The words Plate's code, strings and tests use for its concepts. One concept, one word.

| Term | Meaning | Avoid |
| --- | --- | --- |
| **Entry** (log entry) | One logged food: a date, a meal, its own copy of the food and the amount eaten. | item, record |
| **Log** (day log) | The entries of one day, split into the four meals, with their totals. | diary, journal |
| **Log date** | A day of the log: the device's local calendar date, as `YYYY-MM-DD`. | day string |
| **Meal** | Breakfast, lunch, dinner or snacks. | slot, category |
| **Subtotal** / **totals** | The nutrients of a meal's entries / of a day's or a meal's entries added up. | sum |
| **Food** | A USDA FoodData Central food in Plate's one shape: `fdcId`, name, brand, nutrients per gram, serving. | product, item |
| **Serving** | The portion USDA gives for a food, with its label and its grams. | portion (USDA's own word, only in `usda-food.ts`) |
| **Nutrition basis** | What a food's nutrition is shown for: its serving, or 100 g. | per-unit |
| **Unit** (entry unit) | How an entry's amount was entered: `grams` or `servings`. | measure (for an entry's unit) |
| **Quantity** | The number entered in the entry's unit; **grams** is what was eaten. | count (for an entry's amount) |
| **Units** | The user's system of measure: `metric` or `imperial`. Only changes how amounts are shown. | unit system |
| **Recent food** | A food the user logged lately, with the amount of its last entry. | favourite, history (History is the 7-day chart tab) |
| **Daily goals** | The four targets together (the Daily goals screen, `GET /goals`). | — |
| **Target** | One daily amount to eat: calories, protein, carbs or fat. The *calorie target* is the calories one. | `goal` in code names for one amount (the screens say "Goal", as the spec does) |
| **Override** | A target the user set, replacing the calculated one; `null` means calculated. | custom goal |
| **Calculated** | Worked out from the profile (Mifflin-St Jeor, activity factor, weight goal). | default, auto |
| **Weight goal** | Lose, keep or gain weight: the profile's `weightGoal` field. | goal (unqualified, in code) |
| **Profile** | Sex, age, height, weight, activity level, weight goal and units. | settings |
| **Body weight** | The user's weight in the profile (kg or lb). Formatted by `formatBodyWeight`. | weight (unqualified) |
| **Food weight** | The weight of food eaten (g or oz). Formatted by `formatFoodWeight`. | weight (unqualified) |
| **Micronutrient** | One of the 16 nutrients of the Nutrients screen. | vitamin (for all of them) |
| **Daily value** | The amount of a micronutrient to measure a day against: its DRI, or its upper limit. | RDA (unless it is one) |
| **Upper limit** | A daily value to stay under: sodium, sugar, saturated fat. | max (for a nutrient's limit) |
| **Session** | A logged-in device: its token is sent as `Authorization: Bearer <token>`. | login (as a noun) |
| **Load** | A screen's state of reading something from the backend: `loading`, `loaded`, `failed` (and `missing` when there is none to read). | ready, state (for a read from the backend) |
| **Label** | Text shown to the user for a value, such as a meal's or a nutrient's. | name (keep *name* for a food's name) |
| **Try again** | The action that reads or sends again after a failure; functions are named `tryAgain` or `reload…`. | retry, attempt |
| **Fake** | A test stand-in that behaves like the real thing (`fakeBackend`, `fakeUsdaClient`). | mock (except Jest's own `jest.mock` and `jest.fn`) |
