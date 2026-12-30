import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { ServerStatusProvider } from "../hooks/useServerStatus";
import { api } from "../lib/api";
import { CONFIG } from "../test/fixtures";

/** Renders and lets the startup health check finish, so no state update happens outside act(). */
async function renderAt(path: string) {
  const result = render(
    <MemoryRouter initialEntries={[path]}>
      <ServerStatusProvider>
        <App />
      </ServerStatusProvider>
    </MemoryRouter>,
  );
  await act(async () => {});
  return result;
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, "health").mockResolvedValue({ status: "ok", service: "cipherlayer", version: "1.0.0" });
  vi.spyOn(api, "ciphers").mockResolvedValue(CONFIG);
  vi.spyOn(api, "activitySummary").mockResolvedValue({ enabled: false });
  vi.spyOn(api, "activityRecent").mockResolvedValue({ enabled: false, operations: [] });
});

describe("Layout and routing", () => {
  it("renders the main navigation with every section", async () => {
    await renderAt("/");
    const nav = screen.getByRole("navigation", { name: "Main" });
    for (const label of ["Home", "Encrypt / Decrypt", "Visualizer", "Cipher Lab", "Learn", "Activity"]) {
      expect(within(nav).getByRole("link", { name: label })).toBeInTheDocument();
    }
  });

  it("marks the current page in the navigation", async () => {
    await renderAt("/lab");
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Cipher Lab" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it.each([
    ["/encrypt", "Encrypt / Decrypt"],
    ["/visualizer", "Cipher Visualizer"],
    ["/lab", "Cipher Lab"],
    ["/learn", "Learn"],
    ["/activity", "Activity"],
  ])("routes %s to its page", async (path, heading) => {
    await renderAt(path);
    expect(screen.getByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
  });

  it("shows a friendly 404 page", async () => {
    await renderAt("/does-not-exist");
    expect(screen.getByRole("heading", { name: /page not found/i })).toBeInTheDocument();
  });

  it("opens and closes the mobile menu", async () => {
    await renderAt("/");
    const toggle = screen.getByRole("button", { name: /toggle menu/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("navigation", { name: "Mobile" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("navigation", { name: "Mobile" })).getByRole("link", { name: "Learn" }));
    expect(screen.queryByRole("navigation", { name: "Mobile" })).not.toBeInTheDocument();
  });

  it("has a skip-to-content link", async () => {
    await renderAt("/");
    expect(screen.getByRole("link", { name: /skip to content/i })).toHaveAttribute("href", "#main");
  });
});

describe("Theme toggle", () => {
  it("switches to dark mode, saves the choice, and switches back", async () => {
    await renderAt("/");
    await userEvent.click(screen.getByRole("button", { name: /switch to dark theme/i }));
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("cipherlayer-theme")).toBe("dark");
    await userEvent.click(screen.getByRole("button", { name: /switch to light theme/i }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem("cipherlayer-theme")).toBe("light");
  });

  it("starts in the saved theme", async () => {
    localStorage.setItem("cipherlayer-theme", "dark");
    await renderAt("/");
    expect(screen.getByRole("button", { name: /switch to light theme/i })).toBeInTheDocument();
  });
});
