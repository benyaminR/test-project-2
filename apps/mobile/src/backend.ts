import {
  type ChangePasswordRequest,
  type DayLog,
  type DaySummary,
  type DeleteAccountRequest,
  type Food,
  type GoalOverrides,
  type GoalsResponse,
  type LogDate,
  type LogEntry,
  type LogEntryChange,
  type LoginRequest,
  type NewLogEntry,
  type Profile,
  type RecentFood,
  type SessionResponse,
  type SignupRequest,
  dayLogSchema,
  foodSchema,
  foodSearchResponseSchema,
  goalsResponseSchema,
  logEntrySchema,
  profileSchema,
  recentFoodsResponseSchema,
  sessionResponseSchema,
  summaryResponseSchema,
} from "@plate/shared";
import { type ApiRequestOptions, requestApi } from "./api";

export async function signUp(request: SignupRequest): Promise<SessionResponse> {
  return sessionResponseSchema.parse(await requestApi("/auth/signup", { method: "POST", body: request }));
}

export async function logIn(request: LoginRequest): Promise<SessionResponse> {
  return sessionResponseSchema.parse(await requestApi("/auth/login", { method: "POST", body: request }));
}

// Calls the backend as the logged-in user.
export type RequestWithSession = (path: string, options?: Omit<ApiRequestOptions, "token">) => Promise<unknown>;

// One function per route a logged-in user calls. Each builds the route's address and checks the
// answer against its shared schema, so a screen only ever gets data of the right shape.
export function createBackend(request: RequestWithSession) {
  return {
    async getProfile(): Promise<Profile> {
      return profileSchema.parse(await request("/profile"));
    },
    async saveProfile(profile: Profile): Promise<Profile> {
      return profileSchema.parse(await request("/profile", { method: "PUT", body: profile }));
    },
    async getGoals(): Promise<GoalsResponse> {
      return goalsResponseSchema.parse(await request("/goals"));
    },
    async saveGoalOverrides(overrides: GoalOverrides): Promise<GoalsResponse> {
      return goalsResponseSchema.parse(await request("/goals", { method: "PUT", body: overrides }));
    },
    async searchFoods(query: string): Promise<Food[]> {
      return foodSearchResponseSchema.parse(await request(`/foods/search?q=${encodeURIComponent(query)}`)).foods;
    },
    async getFood(fdcId: string): Promise<Food> {
      return foodSchema.parse(await request(`/foods/${encodeURIComponent(fdcId)}`));
    },
    async getDayLog(date: LogDate): Promise<DayLog> {
      return dayLogSchema.parse(await request(`/log?date=${encodeURIComponent(date)}`));
    },
    async addEntry(entry: NewLogEntry): Promise<LogEntry> {
      return logEntrySchema.parse(await request("/log/entries", { method: "POST", body: entry }));
    },
    async changeEntry(id: number, change: LogEntryChange): Promise<LogEntry> {
      return logEntrySchema.parse(await request(`/log/entries/${id}`, { method: "PATCH", body: change }));
    },
    async deleteEntry(id: number): Promise<void> {
      await request(`/log/entries/${id}`, { method: "DELETE" });
    },
    async getRecentFoods(): Promise<RecentFood[]> {
      return recentFoodsResponseSchema.parse(await request("/recent-foods")).foods;
    },
    async getSummary(from: LogDate, to: LogDate): Promise<DaySummary[]> {
      return summaryResponseSchema.parse(await request(`/summary?from=${from}&to=${to}`)).days;
    },
    async changePassword(change: ChangePasswordRequest): Promise<void> {
      await request("/me/password", { method: "PUT", body: change });
    },
    async deleteAccount(confirmation: DeleteAccountRequest): Promise<void> {
      await request("/me", { method: "DELETE", body: confirmation });
    },
    async logOut(): Promise<void> {
      await request("/auth/logout", { method: "POST" });
    },
  };
}

export type Backend = ReturnType<typeof createBackend>;
