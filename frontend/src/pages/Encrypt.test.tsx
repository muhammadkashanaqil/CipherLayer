import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Encrypt from "./Encrypt";
import { ServerStatusProvider } from "../hooks/useServerStatus";
import { ApiError, api } from "../lib/api";
import { CONFIG, OK_HEALTH } from "../test/fixtures";

function renderPage(path = "/encrypt") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ServerStatusProvider>
        <Encrypt />
      </ServerStatusProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, "health").mockResolvedValue(OK_HEALTH);
  vi.spyOn(api, "ciphers").mockResolvedValue(CONFIG);
});

describe("Encrypt page", () => {
  it("opens on the Encrypt tab", async () => {
    renderPage();
    expect(await screen.findByRole("button", { name: /^encrypt file$/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Encrypt" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Decrypt" })).toHaveAttribute("aria-selected", "false");
  });

  it("opens on the Decrypt tab when the link says so", async () => {
    renderPage("/encrypt?mode=decrypt");
    expect(await screen.findByRole("button", { name: /^decrypt file$/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Decrypt" })).toHaveAttribute("aria-selected", "true");
  });

  it("switches between the two modes", async () => {
    renderPage();
    await screen.findByRole("button", { name: /^encrypt file$/i });
    await userEvent.click(screen.getByRole("tab", { name: "Decrypt" }));
    expect(screen.getByRole("button", { name: /^decrypt file$/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^encrypt file$/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Encrypt" }));
    expect(screen.getByRole("button", { name: /^encrypt file$/i })).toBeInTheDocument();
  });

  it("discloses server processing and temporary upload storage", async () => {
    renderPage();
    expect(await screen.findByText(/larger uploads may use temporary storage/i)).toBeInTheDocument();
  });

  it("waits for the server before loading the forms", async () => {
    let wake!: () => void;
    vi.spyOn(api, "health").mockImplementation(() => new Promise((r) => (wake = () => r(OK_HEALTH))));
    renderPage();
    expect(screen.getByText(/connecting to the server/i)).toBeInTheDocument();
    expect(api.ciphers).not.toHaveBeenCalled();
    await act(async () => wake());
    expect(await screen.findByRole("button", { name: /^encrypt file$/i })).toBeInTheDocument();
  });

  it("shows an error with a retry button if the cipher list cannot be loaded", async () => {
    vi.spyOn(api, "ciphers").mockRejectedValueOnce(new ApiError(500, "internal_error", "Internal server error.")).mockResolvedValueOnce(CONFIG);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Internal server error.");
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    await waitFor(() => expect(screen.getByRole("button", { name: /^encrypt file$/i })).toBeInTheDocument());
  });

  it("shows an error if the server cannot be reached", async () => {
    vi.spyOn(api, "health").mockRejectedValue(new ApiError(0, "network_error", "Cannot reach the server."));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/not reachable/i);
  });
});
