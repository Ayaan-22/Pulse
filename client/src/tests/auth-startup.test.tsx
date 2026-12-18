import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "../App";
import api, { waitForAuthApi } from "../lib/api";

vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  waitForAuthApi: vi.fn(),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

it("keeps the login form visible while a saved session cannot be restored", async () => {
  window.history.replaceState(null, "", "/");
  localStorage.setItem("token", "saved-token");
  localStorage.setItem("refresh_token", "saved-refresh-token");
  vi.mocked(waitForAuthApi).mockRejectedValue(new Error("API unavailable"));
  let failSessionCheck!: (error: Error) => void;
  const sessionCheck = new Promise<never>((_, reject) => {
    failSessionCheck = reject;
  });
  const get = vi.spyOn(api, "get").mockReturnValue(sessionCheck);

  render(<App />);

  const heading = await screen.findByRole("heading", { name: "Sign in to Pulse" });
  const email = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });
  fireEvent.change(email, { target: { value: "visitor@example.com" } });
  expect(get).toHaveBeenCalledWith("/users/me");

  await act(async () => failSessionCheck(new Error("API unavailable")));

  expect(screen.getByRole("heading", { name: "Sign in to Pulse" })).toBe(heading);
  expect(email.value).toBe("visitor@example.com");
  expect(localStorage.getItem("refresh_token")).toBe("saved-refresh-token");
});
