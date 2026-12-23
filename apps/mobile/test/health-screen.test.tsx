import { renderRouter, screen } from "expo-router/testing-library";
import HealthScreen from "../app/index";

function fakeFetch(respond: () => Promise<Response>) {
  const fetchMock = jest.fn(respond);
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

describe("the health screen", () => {
  it("says the server answers when /health is ok", async () => {
    const fetchMock = fakeFetch(async () => new Response(JSON.stringify({ status: "ok" }), { status: 200 }));

    await renderRouter({ index: HealthScreen });

    expect(await screen.findByText("The server answers.")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/health");
  });

  it("says the server doesn't answer when the request fails", async () => {
    fakeFetch(async () => {
      throw new TypeError("Network request failed");
    });

    await renderRouter({ index: HealthScreen });

    expect(await screen.findByText("The server doesn't answer.")).toBeVisible();
  });

  it("says the server doesn't answer when it replies with an error", async () => {
    fakeFetch(async () => new Response("Bad gateway", { status: 502 }));

    await renderRouter({ index: HealthScreen });

    expect(await screen.findByText("The server doesn't answer.")).toBeVisible();
  });
});
