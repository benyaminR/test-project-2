import { healthResponseSchema } from "@plate/shared";

export const apiUrl = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";

// Asks the server for `GET /health`; true when it answers with the shared health response.
export async function checkServerAnswers(): Promise<boolean> {
  try {
    const response = await fetch(`${apiUrl}/health`);
    if (!response.ok) return false;
    return healthResponseSchema.safeParse(await response.json()).success;
  } catch {
    return false;
  }
}
