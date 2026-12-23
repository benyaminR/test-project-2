import {
  type ErrorCode,
  type LoginRequest,
  type SessionResponse,
  type SignupRequest,
  errorResponseSchema,
  sessionResponseSchema,
} from "@plate/shared";

export const apiUrl = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";

// The backend answered with an error status; `code` is its shared error code when it sent one.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | undefined,
  ) {
    super(`The backend answered ${status}${code ? ` (${code})` : ""}`);
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
}

// Calls the backend and answers the parsed JSON body, or throws an ApiError for an error status.
// A failed network request throws as `fetch` does.
export async function requestApi(path: string, { method = "GET", body, token }: ApiRequestOptions = {}): Promise<unknown> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token !== undefined) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = errorResponseSchema.safeParse(await response.json().catch(() => undefined));
    throw new ApiError(response.status, error.success ? error.data.error : undefined);
  }
  return response.status === 204 ? undefined : response.json();
}

export async function signUp(request: SignupRequest): Promise<SessionResponse> {
  return sessionResponseSchema.parse(await requestApi("/auth/signup", { method: "POST", body: request }));
}

export async function logIn(request: LoginRequest): Promise<SessionResponse> {
  return sessionResponseSchema.parse(await requestApi("/auth/login", { method: "POST", body: request }));
}
