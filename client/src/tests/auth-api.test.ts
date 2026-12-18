import axios, { AxiosError } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiBase, AUTH_UNAVAILABLE_MESSAGE, errorMessage, waitForAuthApi } from "../lib/api";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Authentication API readiness", () => {
  it("shares a health check and waits for the API through a cold start", async () => {
    vi.useFakeTimers();
    const get = vi.spyOn(axios, "get")
      .mockRejectedValueOnce(new AxiosError("Network error", "ERR_NETWORK"))
      .mockResolvedValueOnce({ data: "Render - Application loading" })
      .mockResolvedValueOnce({ data: { status: "ok" } });

    const ready = waitForAuthApi();
    expect(waitForAuthApi()).toBe(ready);
    await vi.advanceTimersByTimeAsync(6000);
    await expect(ready).resolves.toBeUndefined();
    expect(get).toHaveBeenCalledTimes(3);
    expect(get).toHaveBeenCalledWith(apiBase + "/health", { timeout: 15000 });
  });

  it("stops waiting when the API remains unavailable and allows a retry", async () => {
    vi.useFakeTimers();
    const get = vi.spyOn(axios, "get").mockRejectedValue(new AxiosError("Offline", "ERR_NETWORK"));

    const result = expect(waitForAuthApi()).rejects.toThrow(AUTH_UNAVAILABLE_MESSAGE);
    await vi.advanceTimersByTimeAsync(65_000);
    await result;

    get.mockResolvedValueOnce({ data: { status: "ok" } });
    await expect(waitForAuthApi()).resolves.toBeUndefined();
  });

  it("explains a request timeout", () => {
    expect(errorMessage(new AxiosError("timeout", "ECONNABORTED"), "Could not sign in"))
      .toBe("Pulse took too long to respond. Please try again.");
  });
});
