// An in-memory stand-in for the iPhone keychain behind `expo-secure-store`.
export const secureStoreItems = new Map<string, string>();

export const fakeSecureStore = {
  getItemAsync: jest.fn(async (key: string) => secureStoreItems.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    secureStoreItems.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    secureStoreItems.delete(key);
  }),
};
