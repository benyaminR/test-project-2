export interface FakeRequest {
  // The whole URL called, to check every request goes to the backend.
  url: string;
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
}

type Answer = { status: number; body?: unknown };

// Replaces `fetch` with a backend that answers each request with `answer`, and records what it was sent.
export function fakeBackend(answer: (request: FakeRequest) => Answer) {
  const requests: FakeRequest[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const request: FakeRequest = {
      url: url.href,
      method: init?.method ?? "GET",
      path: url.pathname + url.search,
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    };
    requests.push(request);
    const { status, body } = answer(request);
    return new Response(body === undefined ? null : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return requests;
}
