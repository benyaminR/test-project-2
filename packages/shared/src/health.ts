import { z } from "zod";

// What `GET /health` answers when the backend is up.
export const healthResponseSchema = z.object({
  status: z.literal("ok"),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
