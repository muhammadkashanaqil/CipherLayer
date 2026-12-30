import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ServerBanner from "./ServerBanner";
import { ServerStatusProvider } from "../hooks/useServerStatus";
import { ApiError, api } from "../lib/api";

function setup(wakeAfterMs = 50) {
  return render(
    <ServerStatusProvider wakeAfterMs={wakeAfterMs}>
      <ServerBanner />
    </ServerStatusProvider>,
  );
}

const OK = { status: "ok", service: "cipherlayer", version: "1.0.0" };

beforeEach(() => vi.restoreAllMocks());
afterEach(() => vi.useRealTimers());

describe("ServerBanner", () => {
  it("shows nothing when the server answers quickly", async () => {
    vi.spyOn(api, "health").mockResolvedValue(OK);
    setup();
    await act(async () => {});
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("tells the user the server is waking up when it is slow, then hides itself", async () => {
    let resolve!: (v: typeof OK) => void;
    vi.spyOn(api, "health").mockImplementation(() => new Promise((r) => (resolve = r)));
    setup(30);
    expect(await screen.findByRole("status")).toHaveTextContent(/waking up the server/i);
    await act(async () => resolve(OK));
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
  });

  it("shows an error with a working retry button", async () => {
    const spy = vi
      .spyOn(api, "health")
      .mockRejectedValueOnce(new ApiError(0, "network_error", "Cannot reach the server."))
      .mockResolvedValueOnce(OK);
    setup();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Cannot reach the server.");
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
