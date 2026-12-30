import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Visualizer from "../../../pages/Visualizer";
import { ServerStatusProvider } from "../../../hooks/useServerStatus";
import { api } from "../../../lib/api";
import { CONFIG, OK_HEALTH } from "../../../test/fixtures";

const button = (name: string) => screen.getByRole("button", {name});
const tap = (name: string) => fireEvent.click(button(name));
function visit(path = "/visualizer?cipher=aes-gcm") {
  render(<MemoryRouter initialEntries={[path]}>
    <ServerStatusProvider><Visualizer/></ServerStatusProvider>
  </MemoryRouter>);
}

beforeEach(async () => {
  const { webcrypto } = await vi.importActual<{webcrypto: Crypto}>("node:crypto");
  vi.stubGlobal("crypto", webcrypto);
  vi.spyOn(api, "health").mockResolvedValue(OK_HEALTH);
  vi.spyOn(api, "ciphers").mockResolvedValue(CONFIG);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("AES visualizer", () => {
  it("lets users move between the existing classical page and the AES lesson", async () => {
    visit("/visualizer?cipher=hill");
    expect(await screen.findByLabelText("Cipher")).toHaveValue("hill");
    await userEvent.click(screen.getByRole("link", {name: "AES-256-GCM"}));
    expect(button("Visualize AES")).toBeEnabled();
    await userEvent.click(screen.getByRole("link", {name: "Classical ciphers"}));
    expect(await screen.findByLabelText("Cipher")).toHaveValue("vigenere");
  });

  it("steps through the sample, verifies it locally and recovers UTF-8 text", async () => {
    const server = vi.spyOn(api, "visualize");
    visit();
    const text = "Learning AES · علی 🔑";
    fireEvent.change(screen.getByLabelText("Practice message"), {target: {value: text}});
    tap("Visualize AES");
    await screen.findByText("Encryption · 1 of 6");
    tap("Next · Counter");
    tap("Block 2");
    tap("Next · AES rounds");
    expect(button("Block 2")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 / 56")).toBeInTheDocument();
    tap("Next step");
    expect(screen.getByText("Round 1 · SubBytes")).toBeInTheDocument();
    tap("Next step");
    expect(screen.getByText("Round 1 · ShiftRows")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name: /Output row 2 column 3/}));
    expect(screen.getByText(/Row 2 moves left 2/)).toBeInTheDocument();
    tap("Hash key H");
    expect(screen.getByText("1 / 56")).toBeInTheDocument();
    tap("Last step");
    expect(screen.getByText("Round 14 · AddRoundKey")).toBeInTheDocument();
    expect(within(screen.getByLabelText("Round operation")).getAllByRole("option")).toHaveLength(3);
    tap("Next · XOR");
    tap("Next · Tag");
    expect(screen.getByLabelText("GHASH step")).toHaveValue("0");
    tap("Next · Result");
    tap("Decrypt this sample");
    await screen.findByText("Decryption · 1 of 6");
    tap("Next · Tag");
    expect(screen.getByText(/Web Crypto accepted/)).toBeInTheDocument();
    tap("Result");
    expect(screen.getByTestId("aes-restored").textContent).toBe(text);
    tap("Replay encryption");
    expect(screen.queryByTestId("aes-restored")).toBeNull();
    tap("Edit sample");
    expect(screen.getByLabelText("Practice message")).toHaveValue(text);
    expect(server).not.toHaveBeenCalled();
    expect(api.ciphers).not.toHaveBeenCalled();
  });

  it("pauses playback when a learner moves to a specific operation", async () => {
    visit();
    tap("Visualize AES");
    await screen.findByText("Encryption · 1 of 6");
    tap("AES rounds");
    tap("Play");
    expect(button("Pause")).toBeEnabled();
    tap("Next step");
    expect(button("Play")).toBeEnabled();
    expect(screen.getByText("2 / 56")).toBeInTheDocument();
  });

  it("keeps the AES lesson available if the API is offline", async () => {
    vi.mocked(api.health).mockRejectedValue(new Error("offline"));
    visit();
    tap("Visualize AES");
    expect(await screen.findByText("Encryption · 1 of 6")).toBeInTheDocument();
  });

  it("enforces byte counts and offers a reset", () => {
    visit();
    fireEvent.change(screen.getByLabelText("Practice message"), {target: {value: "🔑".repeat(17)}});
    expect(button("Visualize AES")).toBeDisabled();
    expect(screen.getByText(/68 \/ 64/)).toBeInTheDocument();
    tap("Use example");
    expect(button("Visualize AES")).toBeEnabled();
    fireEvent.change(screen.getByLabelText(/Public header/), {target: {value: "a".repeat(33)}});
    expect(button("Visualize AES")).toBeDisabled();
  });

  it("shows a secure-context hint if Web Crypto is unavailable", async () => {
    vi.stubGlobal("crypto", {});
    visit();
    tap("Visualize AES");
    expect(await screen.findByRole("alert")).toHaveTextContent("HTTPS or localhost");
    expect(screen.queryByText("Encryption · 1 of 6")).toBeNull();
  });
});
