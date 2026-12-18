import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import toast from "react-hot-toast";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import api, { AUTH_UNAVAILABLE_MESSAGE, waitForAuthApi } from "../lib/api";

vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  waitForAuthApi: vi.fn(),
}));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  cleanup();
  toast.remove();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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

it("shows one status toast and restores the sign-in button when the API is unavailable", async () => {
  window.history.replaceState(null, "", "/login");
  let failReadinessCheck!: (error: Error) => void;
  vi.mocked(waitForAuthApi).mockReturnValue(new Promise<never>((_, reject) => {
    failReadinessCheck = reject;
  }));
  const post = vi.spyOn(api, "post");
  render(<App />);

  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "visitor@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  const busyButton = await screen.findByRole<HTMLButtonElement>("button", { name: "Signing in…" });
  expect(busyButton.disabled).toBe(true);
  expect(busyButton.querySelector(".pulse-spinner")).toBeTruthy();
  expect(await screen.findByText("Connecting to Pulse…")).toBeTruthy();

  await act(async () => failReadinessCheck(new Error(AUTH_UNAVAILABLE_MESSAGE)));

  expect(screen.getAllByText(AUTH_UNAVAILABLE_MESSAGE)).toHaveLength(1);
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Sign in" }).disabled).toBe(false));
  expect(post).not.toHaveBeenCalled();
});

it("limits the credential request to the time left after a cold start", async () => {
  window.history.replaceState(null, "", "/login");
  const clock = vi.spyOn(Date, "now").mockReturnValue(100_000);
  let markReady!: () => void;
  vi.mocked(waitForAuthApi).mockReturnValue(new Promise<void>((resolve) => {
    markReady = resolve;
  }));
  vi.spyOn(api, "get").mockResolvedValue({ data: [] });
  const post = vi.spyOn(api, "post").mockRejectedValue(new Error("Request timed out"));
  render(<App />);

  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "visitor@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByText("Connecting to Pulse…");

  clock.mockReturnValue(160_000);
  await act(async () => markReady());

  expect(post).toHaveBeenCalledExactlyOnceWith(
    "/auth/login",
    { email: "visitor@example.com", password: "test-password" },
    expect.objectContaining({ timeout: 5_000 }),
  );
});
