import type { FastifyInstance } from "fastify";
import { type SignupRequest, sessionResponseSchema } from "@plate/shared";

// The test accounts of `.project-flow/test-setup.md`.
const testAccounts: SignupRequest[] = [
  { email: "tester@example.com", password: "testpass123" },
  { email: "spare@example.com", password: "sparepass123" },
];

// Creates the test accounts through the routes, as the app would; returns each account's session token.
export async function seedTestData(app: FastifyInstance): Promise<Map<string, string>> {
  const tokens = new Map<string, string>();
  for (const account of testAccounts) {
    const response = await app.inject({ method: "POST", url: "/auth/signup", payload: account });
    if (response.statusCode !== 201) {
      throw new Error(`Signing up ${account.email} answered ${response.statusCode}: ${response.body}`);
    }
    tokens.set(account.email, sessionResponseSchema.parse(response.json()).token);
  }
  return tokens;
}
