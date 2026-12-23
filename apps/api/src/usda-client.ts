// The only part of the backend that talks to USDA FoodData Central. The app takes it as a
// dependency, so tests pass a fake and never touch the network.
export interface UsdaClient {
  readonly apiKey: string | undefined;
}

export function createUsdaClient(apiKey: string | undefined): UsdaClient {
  return { apiKey };
}
