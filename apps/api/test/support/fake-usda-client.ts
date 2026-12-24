import type { UsdaClient } from "../../src/usda-client";

// A USDA client that answers from recorded USDA data instead of the network. Any call a test
// did not set up fails, as USDA would.
export function fakeUsdaClient(answers: Partial<UsdaClient> = {}): UsdaClient {
  return {
    searchFoods: async () => {
      throw new Error("The fake USDA client was not given a search answer");
    },
    getFood: async () => {
      throw new Error("The fake USDA client was not given a food answer");
    },
    ...answers,
  };
}
