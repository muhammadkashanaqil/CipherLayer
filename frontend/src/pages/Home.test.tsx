import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./Home";
import { ServerStatusProvider } from "../hooks/useServerStatus";
import { ApiError, api } from "../lib/api";
import type { CiphersResponse } from "../lib/types";

const DATA: CiphersResponse = {
  ciphers: [
    { id: 1, name: "vigenere", display_name: "Vigenère", description: "d", key_help: "k", file_mode: true },
    { id: 6, name: "caesar", display_name: "Caesar", description: "d", key_help: "k", file_mode: false },
  ],
  limits: { max_file_bytes: 5 * 1024 * 1024, min_password_chars: 8, max_password_chars: 256, max_sequence: 10, max_trace_chars: 200 },
};

function renderHome() {
  return render(
    <MemoryRouter>
      <ServerStatusProvider>
        <Home />
      </ServerStatusProvider>
    </MemoryRouter>,
  );
}

/** Same, but waits for the startup health check and cipher loading to finish inside act(). */
async function renderHomeSettled() {
  const result = renderHome();
  await act(async () => {});
  return result;
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, "health").mockResolvedValue({ status: "ok", service: "cipherlayer", version: "1.0.0" });
});

describe("Home page", () => {
  it("shows the hero, the two layers and the feature links", async () => {
    vi.spyOn(api, "ciphers").mockResolvedValue(DATA);
    await renderHomeSettled();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/encrypt files/i);
    expect(screen.getByRole("heading", { name: /layer 1/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /layer 2/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /cipher lab/i })).toHaveAttribute("href", "/lab");
  });

  it("loads the ciphers and limits from the backend", async () => {
    vi.spyOn(api, "ciphers").mockResolvedValue(DATA);
    renderHome();
    expect(await screen.findByText(/connected: 2 ciphers available/i)).toBeInTheDocument();
    const list = screen.getByRole("list", { name: /available ciphers/i });
    expect(list).toHaveTextContent("Vigenère");
    expect(list).toHaveTextContent("Caesar");
    expect(screen.getByText("5.0 MB")).toBeInTheDocument();
    expect(screen.getByText("8 characters")).toBeInTheDocument();
  });

  it("shows an error and can retry when the cipher list fails", async () => {
    const spy = vi
      .spyOn(api, "ciphers")
      .mockRejectedValueOnce(new ApiError(500, "internal_error", "Internal server error."))
      .mockResolvedValueOnce(DATA);
    renderHome();
    expect(await screen.findByRole("alert")).toHaveTextContent("Internal server error.");
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    await waitFor(() => expect(screen.getByText(/connected: 2 ciphers available/i)).toBeInTheDocument());
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("does not ask for ciphers until the server is awake", async () => {
    let wake!: () => void;
    vi.spyOn(api, "health").mockImplementation(
      () => new Promise((resolve) => (wake = () => resolve({ status: "ok", service: "cipherlayer", version: "1.0.0" }))),
    );
    const ciphers = vi.spyOn(api, "ciphers").mockResolvedValue(DATA);
    renderHome();
    expect(screen.getByText(/connecting to the server/i)).toBeInTheDocument();
    expect(ciphers).not.toHaveBeenCalled();
    await act(async () => wake());
    expect(await screen.findByText(/connected: 2 ciphers available/i)).toBeInTheDocument();
    expect(ciphers).toHaveBeenCalledTimes(1);
  });
});
