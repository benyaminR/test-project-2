// The only part of the backend that talks to USDA FoodData Central. The app takes it as a
// dependency, so tests pass a fake and never touch the network.
export interface UsdaClient {
  // USDA's search response for `query`; throws when USDA fails or is too slow.
  searchFoods(query: string): Promise<unknown>;
  // USDA's food with this id, or null when USDA has none; throws when USDA fails or is too slow.
  getFood(fdcId: number): Promise<unknown>;
}

export interface UsdaClientOptions {
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
}

const usdaApiUrl = "https://api.nal.usda.gov/fdc/v1";
const usdaTimeoutMs = 10_000;
// The data types searched, and how many results come back.
const searchedDataTypes = "Foundation,SR Legacy,Branded";
const searchPageSize = "25";

export function createUsdaClient(
  apiKey: string | undefined,
  { fetch = globalThis.fetch, timeoutMs = usdaTimeoutMs }: UsdaClientOptions = {},
): UsdaClient {
  // Answers the parsed body, or null for a 404. The timeout covers reading the body too.
  async function requestUsda(path: string, query: Record<string, string> = {}): Promise<unknown> {
    if (apiKey === undefined) throw new Error("USDA_API_KEY is not set");
    const url = new URL(`${usdaApiUrl}${path}`);
    for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);

    const response = await fetch(url, {
      headers: { "X-Api-Key": apiKey },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`USDA answered ${response.status}`);
    return response.json();
  }

  return {
    async searchFoods(query) {
      const found = await requestUsda("/foods/search", {
        query,
        dataType: searchedDataTypes,
        pageSize: searchPageSize,
      });
      if (found === null) throw new Error("USDA answered 404 to a search");
      return found;
    },
    getFood: (fdcId) => requestUsda(`/food/${fdcId}`),
  };
}
