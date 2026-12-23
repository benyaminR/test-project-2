import type { FastifyInstance } from "fastify";
import { type Profile, type SignupRequest, sessionResponseSchema } from "@plate/shared";

// The test accounts of `.project-flow/test-setup.md`, each with its profile.
const testAccounts: { account: SignupRequest; profile: Profile }[] = [
  {
    account: { email: "tester@example.com", password: "testpass123" },
    profile: { sex: "female", age: 30, heightCm: 165, weightKg: 60, activityLevel: "moderate", goal: "keep", units: "metric" },
  },
  {
    account: { email: "spare@example.com", password: "sparepass123" },
    profile: { sex: "male", age: 40, heightCm: 180, weightKg: 80, activityLevel: "light", goal: "keep", units: "metric" },
  },
];

function expectStatus(response: { statusCode: number; body: string }, statusCode: number, what: string) {
  if (response.statusCode !== statusCode) {
    throw new Error(`${what} answered ${response.statusCode}: ${response.body}`);
  }
}

// Creates the test accounts through the routes, as the app would; returns each account's session token.
export async function seedTestData(app: FastifyInstance): Promise<Map<string, string>> {
  const tokens = new Map<string, string>();
  for (const { account, profile } of testAccounts) {
    const signup = await app.inject({ method: "POST", url: "/auth/signup", payload: account });
    expectStatus(signup, 201, `Signing up ${account.email}`);
    const { token } = sessionResponseSchema.parse(signup.json());
    tokens.set(account.email, token);

    const headers = { authorization: `Bearer ${token}` };
    const saved = await app.inject({ method: "PUT", url: "/profile", headers, payload: profile });
    expectStatus(saved, 200, `Setting the profile of ${account.email}`);
  }
  return tokens;
}
