import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Visualizer from "./Visualizer";
import { ServerStatusProvider } from "../hooks/useServerStatus";
import { ApiError, api } from "../lib/api";
import { CONFIG, OK_HEALTH } from "../test/fixtures";
import { trace } from "../test/traces";

function renderPage() {
  return render(
    <MemoryRouter>
      <ServerStatusProvider>
        <Visualizer />
      </ServerStatusProvider>
    </MemoryRouter>,
  );
}

const run = () => userEvent.click(screen.getByRole("button", { name: /^visualize$/i }));
const output = () => screen.getByTestId("output");

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, "health").mockResolvedValue(OK_HEALTH);
  vi.spyOn(api, "ciphers").mockResolvedValue(CONFIG);
});
afterEach(() => vi.useRealTimers());

async function ready() {
  renderPage();
  await screen.findByRole("button", { name: /^visualize$/i });
}

describe("Visualizer page: form", () => {
  it("starts with a Vigenère example and explains the key", async () => {
    await ready();
    expect(screen.getByLabelText("Cipher")).toHaveValue("vigenere");
    expect(screen.getByLabelText(/text to encrypt/i)).toHaveValue("ATTACK AT DAWN");
    expect(screen.getByLabelText("Key")).toHaveValue("LEMON");
    expect(screen.getByText("Key help for Vigenère.")).toBeInTheDocument();
    expect(screen.getByText(/12 letters \(max 200\)/i)).toBeInTheDocument();
  });

  it("offers all six ciphers", async () => {
    await ready();
    const options = within(screen.getByLabelText("Cipher")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Vigenère", "Playfair", "Hill", "Autokey", "Columnar Transposition", "Caesar"]);
  });

  it("loads the matching example when the cipher changes", async () => {
    await ready();
    await userEvent.selectOptions(screen.getByLabelText("Cipher"), "playfair");
    expect(screen.getByLabelText("Key")).toHaveValue("MONARCHY");
    expect(screen.getByLabelText(/text to encrypt/i)).toHaveValue("INSTRUMENTS");
    expect(screen.getByText("Playfair cipher")).toBeInTheDocument();
  });

  it("counts only letters and ignores spaces and punctuation", async () => {
    await ready();
    await userEvent.clear(screen.getByLabelText(/text to encrypt/i));
    await userEvent.type(screen.getByLabelText(/text to encrypt/i), "Hi, there! 123");
    expect(screen.getByText(/7 letters \(max 200\)/i)).toBeInTheDocument();
  });

  it("disables Visualize when there is nothing to encrypt, no key, or too much text", async () => {
    await ready();
    const text = screen.getByLabelText(/text to encrypt/i);
    await userEvent.clear(text);
    await userEvent.type(text, "123 !!!");
    expect(screen.getByRole("button", { name: /^visualize$/i })).toBeDisabled();

    fireEvent.change(text, { target: { value: "A".repeat(201) } });
    expect(screen.getByText(/201 letters/i)).toHaveClass("text-red-700");
    expect(screen.getByRole("button", { name: /^visualize$/i })).toBeDisabled();

    fireEvent.change(text, { target: { value: "HELLO" } });
    expect(screen.getByRole("button", { name: /^visualize$/i })).toBeEnabled();
    await userEvent.clear(screen.getByLabelText("Key"));
    expect(screen.getByRole("button", { name: /^visualize$/i })).toBeDisabled();
  });

  it("'Use example' restores the starting example", async () => {
    await ready();
    await userEvent.clear(screen.getByLabelText("Key"));
    await userEvent.type(screen.getByLabelText("Key"), "OTHER");
    await userEvent.click(screen.getByRole("button", { name: /use example/i }));
    expect(screen.getByLabelText("Key")).toHaveValue("LEMON");
  });
});

describe("Visualizer page: running and stepping", () => {
  it("sends the request and shows the first step", async () => {
    const spy = vi.spyOn(api, "visualize").mockResolvedValue(trace("vigenere", "encrypt"));
    await ready();
    await run();
    expect(spy).toHaveBeenCalledWith({ cipher: "vigenere", text: "ATTACK AT DAWN", key: "LEMON", mode: "encrypt" });
    expect(await screen.findByRole("group", { name: /step controls/i })).toBeInTheDocument();
    expect(output()).toHaveTextContent("L");
    expect(screen.getByText("1 / 12")).toBeInTheDocument();
    expect(screen.getByText(/output so far/i)).toBeInTheDocument();
  });

  it("steps forward and back, and the output grows with each step", async () => {
    vi.spyOn(api, "visualize").mockResolvedValue(trace("vigenere", "encrypt"));
    await ready();
    await run();
    await screen.findByRole("group", { name: /step controls/i });
    await userEvent.click(screen.getByRole("button", { name: "Next step" }));
    await userEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(output()).toHaveTextContent("LXF");
    await userEvent.click(screen.getByRole("button", { name: "Previous step" }));
    expect(output()).toHaveTextContent("LX");
    expect(output()).not.toHaveTextContent("LXF");
    expect(screen.getByRole("button", { name: "First step" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "First step" }));
    expect(screen.getByRole("button", { name: "Previous step" })).toBeDisabled();
  });

  it("jumps with the slider and shows the final result with copy buttons", async () => {
    vi.spyOn(api, "visualize").mockResolvedValue(trace("vigenere", "encrypt"));
    await ready();
    await run();
    const slider = await screen.findByRole("slider", { name: "Step" });
    fireEvent.change(slider, { target: { value: "11" } });
    expect(output()).toHaveTextContent("LXFOPVEFRNHR");
    expect(screen.queryByText(/output so far/i)).not.toBeInTheDocument();             // finished: no longer "so far"
    expect(screen.getByRole("button", { name: "Copy output" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next step" })).toBeDisabled();
  });

  it("plays automatically and stops at the last step", async () => {
    vi.spyOn(api, "visualize").mockResolvedValue(trace("hill", "encrypt"));
    await ready();
    await userEvent.selectOptions(screen.getByLabelText("Cipher"), "hill");
    await run();
    await screen.findByRole("group", { name: /step controls/i });
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    for (let i = 0; i < 4; i++) await act(async () => void vi.advanceTimersByTime(800));
    expect(screen.getByText("4 / 4")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(output()).toHaveTextContent(trace("hill", "encrypt").output);
  });

  it("offers to decrypt the result, and runs the decryption of exactly that text", async () => {
    const spy = vi.spyOn(api, "visualize")
      .mockResolvedValueOnce(trace("vigenere", "encrypt"))
      .mockResolvedValueOnce(trace("vigenere", "decrypt"));
    await ready();
    await run();
    expect(screen.queryByRole("button", { name: /decrypt this result/i })).not.toBeInTheDocument();   // only at the end
    fireEvent.change(await screen.findByRole("slider", { name: "Step" }), { target: { value: "11" } });
    await userEvent.click(screen.getByRole("button", { name: /now decrypt this result/i }));

    expect(spy).toHaveBeenLastCalledWith({ cipher: "vigenere", text: "LXFOPVEFRNHR", key: "LEMON", mode: "decrypt" });
    await waitFor(() => expect(screen.getByLabelText(/text to decrypt/i)).toHaveValue("LXFOPVEFRNHR"));
    expect(screen.getByRole("radio", { name: "Decrypt" })).toBeChecked();
    expect(await screen.findByText("1 / 12")).toBeInTheDocument();                       // fresh player for the new trace
    expect(screen.queryByRole("button", { name: /decrypt this result/i })).not.toBeInTheDocument();
  });

  it("warns that Playfair decryption can differ slightly from the original text", async () => {
    vi.spyOn(api, "visualize").mockResolvedValue(trace("playfair", "decrypt"));
    await ready();
    await userEvent.selectOptions(screen.getByLabelText("Cipher"), "playfair");
    await userEvent.click(screen.getByRole("radio", { name: "Decrypt" }));
    await run();
    const slider = await screen.findByRole("slider", { name: "Step" });
    expect(screen.queryByTestId("playfair-note")).not.toBeInTheDocument();           // not until the end
    fireEvent.change(slider, { target: { value: String(trace("playfair", "decrypt").steps.length - 1) } });
    expect(screen.getByTestId("playfair-note")).toHaveTextContent(/filler letters/i);
  });

  it("does not show the Playfair note for other ciphers", async () => {
    vi.spyOn(api, "visualize").mockResolvedValue(trace("vigenere", "decrypt"));
    await ready();
    await userEvent.click(screen.getByRole("radio", { name: "Decrypt" }));
    await run();
    fireEvent.change(await screen.findByRole("slider", { name: "Step" }), { target: { value: "11" } });
    expect(screen.queryByTestId("playfair-note")).not.toBeInTheDocument();
  });

  it("resets the player when a new trace arrives", async () => {
    vi.spyOn(api, "visualize").mockResolvedValueOnce(trace("vigenere", "encrypt")).mockResolvedValueOnce(trace("caesar", "encrypt"));
    await ready();
    await run();
    fireEvent.change(await screen.findByRole("slider", { name: "Step" }), { target: { value: "5" } });
    await userEvent.selectOptions(screen.getByLabelText("Cipher"), "caesar");
    expect(screen.queryByRole("group", { name: /step controls/i })).not.toBeInTheDocument();   // old trace cleared
    await run();
    expect(await screen.findByText("1 / 10")).toBeInTheDocument();
  });

  it.each([["playfair", "playfair"], ["hill", "hill"], ["transposition", "transposition"], ["autokey", "autokey"], ["caesar", "caesar"]])(
    "shows the %s visualization",
    async (name) => {
      vi.spyOn(api, "visualize").mockResolvedValue(trace(name, "encrypt"));
      await ready();
      await userEvent.selectOptions(screen.getByLabelText("Cipher"), name);
      await run();
      expect(await screen.findByRole("group", { name: /step controls/i })).toBeInTheDocument();
      expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
    },
  );
});

describe("Visualizer page: errors and loading", () => {
  it("shows the server's message when the text or key is invalid", async () => {
    vi.spyOn(api, "visualize").mockRejectedValue(new ApiError(422, "invalid_input", "This key matrix is not invertible mod 26 (determinant 0)."));
    await ready();
    await userEvent.selectOptions(screen.getByLabelText("Cipher"), "hill");
    await run();
    expect(await screen.findByRole("alert")).toHaveTextContent(/not invertible/i);
    expect(screen.queryByRole("group", { name: /step controls/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^visualize$/i })).toBeEnabled();         // can fix the key and retry
  });

  it("clears an old error after a successful run", async () => {
    vi.spyOn(api, "visualize").mockRejectedValueOnce(new ApiError(422, "invalid_input", "Bad key.")).mockResolvedValueOnce(trace("vigenere", "encrypt"));
    await ready();
    await run();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await run();
    await screen.findByRole("group", { name: /step controls/i });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("waits for the server before showing the tool", async () => {
    let wake!: () => void;
    vi.spyOn(api, "health").mockImplementation(() => new Promise((r) => (wake = () => r(OK_HEALTH))));
    renderPage();
    expect(screen.getByText(/connecting to the server/i)).toBeInTheDocument();
    await act(async () => wake());
    expect(await screen.findByRole("button", { name: /^visualize$/i })).toBeInTheDocument();
  });

  it("offers a retry if the cipher list fails to load", async () => {
    vi.spyOn(api, "ciphers").mockRejectedValueOnce(new ApiError(500, "internal_error", "Internal server error.")).mockResolvedValueOnce(CONFIG);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Internal server error.");
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(await screen.findByRole("button", { name: /^visualize$/i })).toBeInTheDocument();
  });
});
