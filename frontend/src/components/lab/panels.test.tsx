import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CaesarPanel from "./CaesarPanel";
import FrequencyPanel from "./FrequencyPanel";
import HillPanel from "./HillPanel";
import TranspositionPanel from "./TranspositionPanel";
import VigenerePanel from "./VigenerePanel";
import { ApiError, api } from "../../lib/api";
import type { Generated } from "../../lib/lab-types";
import { LAB } from "../../test/labFixtures";

beforeEach(() => vi.restoreAllMocks());

const FIVE_HUNDRED = LAB.vig_ct;                          // 664 letters
const button = (name: RegExp | string) => screen.getByRole("button", { name });

// ------------------------------------------------------------------ Frequency
describe("FrequencyPanel", () => {
  it("is disabled until there is text", () => {
    render(<FrequencyPanel ciphertext="" />);
    expect(button(/analyse the ciphertext/i)).toBeDisabled();
    expect(screen.getByText(/enter or generate some text/i)).toBeInTheDocument();
  });

  it("analyses the ciphertext and shows statistics, advice and a chart", async () => {
    const spy = vi.spyOn(api.lab, "frequency").mockResolvedValue(LAB.frequency_vigenere);
    const { container } = render(<FrequencyPanel ciphertext={LAB.vig_ct} />);
    await userEvent.click(button(/analyse the ciphertext/i));

    expect(spy).toHaveBeenCalledWith(LAB.vig_ct);
    const r = LAB.frequency_vigenere;
    expect(await screen.findByText(r.ic.toFixed(4))).toBeInTheDocument();
    expect(screen.getByText(String(r.length))).toBeInTheDocument();
    expect(screen.getByText(r.suggestion)).toBeInTheDocument();
    expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(52);            // 26 letters x 2 series
    expect(within(screen.getByRole("list", { name: /most common letters/i })).getAllByRole("listitem")).toHaveLength(5);
    expect(within(screen.getByRole("list", { name: /letter pairs/i })).getAllByRole("listitem").length).toBeGreaterThan(3);
  });

  it("shows the flat IC of a polyalphabetic cipher versus English", async () => {
    vi.spyOn(api.lab, "frequency").mockResolvedValueOnce(LAB.frequency_vigenere).mockResolvedValueOnce(LAB.frequency_english);
    const { rerender } = render(<FrequencyPanel ciphertext={"A".repeat(100) + "B"} />);
    await userEvent.click(button(/analyse/i));
    expect((await screen.findAllByText(/flatter than english/i)).length).toBeGreaterThanOrEqual(2);      // the stat hint and the advice
    rerender(<FrequencyPanel ciphertext="ENGLISH TEXT HERE" />);                      // changing the text clears old results
    expect(screen.queryByText(/flatter than english/i)).not.toBeInTheDocument();
    await userEvent.click(button(/analyse/i));
    expect(await screen.findByText(/close to english \(0\.067\)/i)).toBeInTheDocument();       // the advice for English-like text
  });

  it("shows the server's error", async () => {
    vi.spyOn(api.lab, "frequency").mockRejectedValue(new ApiError(422, "invalid_input", "Text needs at least 2 letters (A-Z); it has 1."));
    render(<FrequencyPanel ciphertext="AB" />);
    fireEvent.click(button(/analyse/i));
    expect(await screen.findByRole("alert")).toHaveTextContent(/at least 2 letters/i);
  });
});

// ------------------------------------------------------------------ Caesar
describe("CaesarPanel", () => {
  it("finds the shift and highlights it in the chart", async () => {
    const spy = vi.spyOn(api.lab, "caesar").mockResolvedValue(LAB.caesar);
    const { container } = render(<CaesarPanel ciphertext={LAB.caesar_ct} />);
    await userEvent.click(button(/try all 26 shifts/i));
    expect(spy).toHaveBeenCalledWith(LAB.caesar_ct);

    expect(await screen.findByText(/most likely key: shift 11 \(letter L\)/i)).toBeInTheDocument();
    expect(screen.getByText(/stands clearly apart/i)).toBeInTheDocument();
    expect(screen.getByTestId("text-Recovered text").textContent).toContain("THEHARBOURWOKESLOWLY");
    const fills = [...container.querySelectorAll(".recharts-bar-rectangle path")].map((p) => p.getAttribute("fill"));
    expect(fills).toHaveLength(26);
    expect(fills.filter((f) => f === "#059669")).toHaveLength(1);
    expect(fills.indexOf("#059669")).toBe(11);
  });

  it("lists all 26 candidates, best first, when asked", async () => {
    vi.spyOn(api.lab, "caesar").mockResolvedValue(LAB.caesar);
    render(<CaesarPanel ciphertext={LAB.caesar_ct} />);
    await userEvent.click(button(/try all 26 shifts/i));
    await screen.findByText(/most likely key/i);
    expect(screen.queryByRole("table", { name: /all 26 caesar shifts/i })).not.toBeInTheDocument();   // closed: not rendered yet
    await userEvent.click(screen.getByText("All 26 candidates"));
    const table = await screen.findByRole("table", { name: /all 26 caesar shifts/i });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(27);
    expect(rows[1]).toHaveTextContent("1");
    expect(rows[1]).toHaveTextContent("11 (L)");
  });

  it("warns when the best shift is not convincing", async () => {
    vi.spyOn(api.lab, "caesar").mockResolvedValue({ ...LAB.caesar, confidence: "low" });
    render(<CaesarPanel ciphertext={LAB.caesar_ct} />);
    await userEvent.click(button(/try all/i));
    expect(await screen.findByRole("note")).toHaveTextContent(/too short, or it is not a caesar/i);
  });

  it("needs at least 8 letters", () => {
    render(<CaesarPanel ciphertext="ABC" />);
    expect(button(/try all/i)).toBeDisabled();
  });
});

// ------------------------------------------------------------------ Vigenère
describe("VigenerePanel", () => {
  it("recovers the key and explains each step", async () => {
    const spy = vi.spyOn(api.lab, "vigenere").mockResolvedValue(LAB.vigenere);
    const { container } = render(<VigenerePanel ciphertext={FIVE_HUNDRED} />);
    await userEvent.click(button(/find the key/i));
    expect(spy).toHaveBeenCalledWith(FIVE_HUNDRED, {});

    expect(await screen.findByText(/recovered key: LEMON/i)).toBeInTheDocument();
    expect(screen.getByText(/key length 5 \(found automatically\)/i)).toBeInTheDocument();
    expect(screen.getByText(/step 1: which key length/i)).toBeInTheDocument();
    expect(screen.getByText(/kasiski: a second opinion/i)).toBeInTheDocument();
    expect(screen.getByText(/step 2: solving each key letter/i)).toBeInTheDocument();

    // IC chart: one bar per tested length, the chosen length (5) highlighted, and a reference line at the English level
    const icChart = screen.getAllByTestId("chart")[0];
    const fills = [...icChart.querySelectorAll(".recharts-bar-rectangle path")].map((p) => p.getAttribute("fill"));
    expect(fills).toHaveLength(LAB.vigenere.max_key_length_tested);
    expect(fills.indexOf("#059669")).toBe(4);
    expect(icChart.querySelector(".recharts-reference-line")).toBeInTheDocument();
    expect(container.querySelectorAll("[data-testid=chart]").length).toBe(2);                 // IC + Kasiski (columns are lazy)
  });

  it("only draws the per-column charts when the section is opened", async () => {
    vi.spyOn(api.lab, "vigenere").mockResolvedValue(LAB.vigenere);
    render(<VigenerePanel ciphertext={FIVE_HUNDRED} />);
    await userEvent.click(button(/find the key/i));
    await screen.findByText(/recovered key/i);
    expect(screen.queryByText(/^Column 1:/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByText(/show the analysis of all 5 columns/i));
    for (let i = 0; i < 5; i++) expect(await screen.findByText(new RegExp(`Column ${i + 1}: key letter`))).toBeInTheDocument();
    expect(screen.getByText(/Column 1: key letter/).textContent).toContain("L");
    expect(screen.getByText(/Column 2: key letter/).textContent).toContain("E");
    expect(screen.getAllByTestId("chart")).toHaveLength(2 + 5);
  });

  it("lets the user force a key length", async () => {
    const spy = vi.spyOn(api.lab, "vigenere").mockResolvedValue(LAB.vigenere_forced);
    render(<VigenerePanel ciphertext={FIVE_HUNDRED} />);
    await userEvent.type(screen.getByLabelText(/key length \(optional\)/i), "10");
    await userEvent.click(button(/break with length 10/i));
    expect(spy).toHaveBeenCalledWith(FIVE_HUNDRED, { key_length: 10 });
    expect(await screen.findByText(/recovered key: LEMONLEMON/i)).toBeInTheDocument();
    expect(screen.getByText(/chosen by you/i)).toBeInTheDocument();
  });

  it("rejects an invalid forced length", async () => {
    render(<VigenerePanel ciphertext={FIVE_HUNDRED} />);
    await userEvent.type(screen.getByLabelText(/key length \(optional\)/i), "0");
    expect(screen.getByText(/whole number from 1 to 40/i)).toBeInTheDocument();
    expect(button(/find the key/i)).toBeDisabled();
  });

  it("shows warnings from the server and needs 20 letters", async () => {
    vi.spyOn(api.lab, "vigenere").mockResolvedValue({ ...LAB.vigenere, warnings: ["Only 60 letters: statistics are unreliable below about 100."] });
    render(<VigenerePanel ciphertext={FIVE_HUNDRED} />);
    await userEvent.click(button(/find the key/i));
    expect(await screen.findByRole("note")).toHaveTextContent(/only 60 letters/i);
    const { unmount } = render(<VigenerePanel ciphertext="ABC" />);
    expect(screen.getAllByRole("button", { name: /find the key/i }).at(-1)).toBeDisabled();
    unmount();
  });
});

// ------------------------------------------------------------------ Hill
describe("HillPanel", () => {
  const generated: Generated = { cipher: "hill", key: "GYBNQKURP", plaintext: LAB.hill_pt + "MORE", ciphertext: LAB.hill_ct_full, note: "" };

  it("explains what is missing before the attack can run", async () => {
    render(<HillPanel ciphertext="" generated={null} />);
    expect(button(/recover the key/i)).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/known plaintext/i), "ABC");
    expect(screen.getByText(/at least 9 letters for a 3×3 key/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/matching ciphertext/i), "ABCDEFGHIJKL");
    await userEvent.clear(screen.getByLabelText(/known plaintext/i));
    await userEvent.type(screen.getByLabelText(/known plaintext/i), "ABCDEFGHI");
    expect(screen.getByText(/must be the same length/i)).toBeInTheDocument();
  });

  it("changes the required length with the block size", async () => {
    render(<HillPanel ciphertext="" generated={null} />);
    await userEvent.selectOptions(screen.getByLabelText(/block size/i), "2");
    await userEvent.type(screen.getByLabelText(/known plaintext/i), "AB");
    expect(screen.getByText(/at least 4 letters for a 2×2 key/i)).toBeInTheDocument();
  });

  it("only offers to fill in the known text for a Hill example generated here", () => {
    const { rerender } = render(<HillPanel ciphertext={LAB.hill_ct_full} generated={generated} />);
    expect(button(/fill in known text/i)).toBeInTheDocument();
    rerender(<HillPanel ciphertext={LAB.hill_ct_full} generated={{ ...generated, cipher: "vigenere" }} />);
    expect(screen.queryByRole("button", { name: /fill in known text/i })).not.toBeInTheDocument();
    rerender(<HillPanel ciphertext={LAB.hill_ct_full} generated={null} />);
    expect(screen.queryByRole("button", { name: /fill in known text/i })).not.toBeInTheDocument();
  });

  it("fills in aligned known text, then recovers the key with the textbook method", async () => {
    const spy = vi.spyOn(api.lab, "hill").mockResolvedValue(LAB.hill_inverse);
    render(<HillPanel ciphertext={LAB.hill_ct_full} generated={generated} />);
    await userEvent.click(button(/fill in known text/i));
    expect(screen.getByLabelText(/known plaintext/i)).toHaveValue(LAB.hill_pt);                 // 54 letters = 6 x 3²
    expect(screen.getByLabelText(/matching ciphertext/i)).toHaveValue(LAB.hill_ct_full.slice(0, 54));
    await userEvent.click(button(/recover the key/i));

    expect(spy).toHaveBeenCalledWith({
      known_plaintext: LAB.hill_pt, known_ciphertext: LAB.hill_ct_full.slice(0, 54), block_size: 3, target_ciphertext: LAB.hill_ct_full,
    });
    expect(await screen.findByText(/key recovered: GYBNQKURP/i)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Recovered key matrix" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Inverse of the recovered key matrix" })).toBeInTheDocument();
    expect(screen.getByText("K = C × P⁻¹ (mod 26)")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Ciphertext matrix C" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Resulting key matrix K" })).toBeInTheDocument();
    expect(screen.getByTestId("text-Decrypted target").textContent).toContain("AGOODLIBRARY");
  });

  it("explains the Chinese-remainder fallback when no single block set is invertible", async () => {
    vi.spyOn(api.lab, "hill").mockResolvedValue(LAB.hill_crt);
    render(<HillPanel ciphertext="" generated={null} />);
    await userEvent.selectOptions(screen.getByLabelText(/block size/i), "2");
    await userEvent.type(screen.getByLabelText(/known plaintext/i), "YELZAAIR");
    await userEvent.type(screen.getByLabelText(/matching ciphertext/i), "QWLPDWKK");
    await userEvent.click(button(/recover the key/i));
    expect(await screen.findByText(/key recovered: DDCF/i)).toBeInTheDocument();
    expect(screen.getByText(/no set of known blocks was invertible mod 26/i, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/modulo 2 and modulo 13/i, { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Ciphertext matrix C" })).not.toBeInTheDocument();
  });

  it("says so honestly when the key cannot be determined", async () => {
    vi.spyOn(api.lab, "hill").mockResolvedValue(LAB.hill_notfound);
    render(<HillPanel ciphertext="" generated={null} />);
    await userEvent.selectOptions(screen.getByLabelText(/block size/i), "2");
    await userEvent.type(screen.getByLabelText(/known plaintext/i), "SECRETWR");
    await userEvent.type(screen.getByLabelText(/matching ciphertext/i), "ABCDEFGH");
    await userEvent.click(button(/recover the key/i));
    expect(await screen.findByRole("note")).toHaveTextContent(/no key found/i);
    expect(screen.getByRole("note")).toHaveTextContent(/too short or too repetitive/i);
    expect(screen.queryByText(/key recovered/i)).not.toBeInTheDocument();
  });

  it("leaves the target out of the request when it is empty", async () => {
    const spy = vi.spyOn(api.lab, "hill").mockResolvedValue(LAB.hill_inverse);
    render(<HillPanel ciphertext="" generated={null} />);
    await userEvent.type(screen.getByLabelText(/known plaintext/i), "ABCDEFGHI");
    await userEvent.type(screen.getByLabelText(/matching ciphertext/i), "JKLMNOPQR");
    await userEvent.click(button(/recover the key/i));
    expect(spy.mock.calls[0][0]).not.toHaveProperty("target_ciphertext");
  });

  it("can copy the ciphertext from above into the target box", async () => {
    render(<HillPanel ciphertext="HELLOCIPHER" generated={null} />);
    await userEvent.click(screen.getByText(/use the ciphertext from above/i));
    expect(screen.getByLabelText(/ciphertext to decrypt with the recovered key/i)).toHaveValue("HELLOCIPHER");
  });
});

// ------------------------------------------------------------------ Transposition
describe("TranspositionPanel", () => {
  it("searches and shows the best guess, the statistics and a ranked table", async () => {
    const spy = vi.spyOn(api.lab, "transposition").mockResolvedValue(LAB.transposition);
    render(<TranspositionPanel ciphertext={LAB.trans_ct} />);
    await userEvent.click(button(/search all column orders/i));
    expect(spy).toHaveBeenCalledWith(LAB.trans_ct, 8);

    const best = LAB.transposition.best!;
    expect(await screen.findByText(new RegExp(`best guess: ${best.key_length} columns, order ${best.column_order.map((c) => c + 1).join("–")}`, "i"))).toBeInTheDocument();
    expect(screen.getByTestId("text-Recovered text").textContent).toContain("THEHARBOURWOKESLOWLY");
    // the whole search space was covered, so "orders tried" and "search space" show the same number
    expect(screen.getAllByText(LAB.transposition.candidates_tried.toLocaleString("en-US"))).toHaveLength(2);
    const rows = within(screen.getByRole("table", { name: /best-scoring column orders/i })).getAllByRole("row");
    expect(rows).toHaveLength(1 + LAB.transposition.results.length);
    expect(rows[1]).toHaveClass("font-semibold");
  });

  it("sends the chosen maximum key length", async () => {
    const spy = vi.spyOn(api.lab, "transposition").mockResolvedValue(LAB.transposition);
    render(<TranspositionPanel ciphertext={LAB.trans_ct} />);
    await userEvent.selectOptions(screen.getByLabelText(/longest key to try/i), "6");
    await userEvent.click(button(/search all column orders/i));
    expect(spy).toHaveBeenCalledWith(LAB.trans_ct, 6);
  });

  it("warns when the search had to stop early", async () => {
    vi.spyOn(api.lab, "transposition").mockResolvedValue({ ...LAB.transposition, timed_out: true });
    render(<TranspositionPanel ciphertext={LAB.trans_ct} />);
    await userEvent.click(button(/search/i));
    expect(await screen.findByRole("note")).toHaveTextContent(/stopped early/i);
  });

  it("refuses texts over 1000 letters and under 12", () => {
    const { rerender } = render(<TranspositionPanel ciphertext={"A".repeat(1001)} />);
    expect(screen.getByText(/at most 1000 letters \(yours has 1001\)/i)).toBeInTheDocument();
    expect(button(/search/i)).toBeDisabled();
    rerender(<TranspositionPanel ciphertext="ABC" />);
    expect(screen.getByText(/at least 12 letters/i)).toBeInTheDocument();
    expect(button(/search/i)).toBeDisabled();
  });

  it("shows the server's message when the length fits no rectangle", async () => {
    vi.spyOn(api.lab, "transposition").mockRejectedValue(new ApiError(422, "invalid_input", "The ciphertext length (23) is not a multiple of any key length from 2 to 8."));
    render(<TranspositionPanel ciphertext={"ABCDEFGHIJKLMNOPQRSTUVW"} />);
    await userEvent.click(button(/search/i));
    expect(await screen.findByRole("alert")).toHaveTextContent(/not a multiple of any key length/i);
  });

  it("shows 'Searching…' while the search runs", async () => {
    let finish!: (r: typeof LAB.transposition) => void;
    vi.spyOn(api.lab, "transposition").mockImplementation(() => new Promise((r) => (finish = r)));
    render(<TranspositionPanel ciphertext={LAB.trans_ct} />);
    await userEvent.click(button(/search all column orders/i));
    expect(button(/searching/i)).toBeDisabled();
    await act(async () => finish(LAB.transposition));
    expect(await screen.findByText(/best guess/i)).toBeInTheDocument();
  });
});
