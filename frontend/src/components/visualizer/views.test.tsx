import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import TraceView from "./TraceView";
import type { HillTrace } from "../../lib/trace";
import { trace } from "../../test/traces";

const view = (name: string, mode: "encrypt" | "decrypt", index: number) => render(<TraceView trace={trace(name, mode)} index={index} />);

describe("shift ciphers (Caesar, Vigenère, Autokey)", () => {
  it("Caesar explains the fixed shift and shows the current calculation", () => {
    view("caesar", "encrypt", 0);
    expect(screen.getByText(/every letter moves 3 places/i)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("H(7) + D(3) = 10 mod 26 = 10 → K");
  });

  it("Vigenère shows the repeating key and the right operation per step", () => {
    view("vigenere", "encrypt", 4);
    expect(screen.getByText(/keyword LEMON repeats/i)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Step 5: letter C");
    expect(screen.getByRole("status")).toHaveTextContent("C(2) + N(13) = 15 mod 26 = 15 → P");
  });

  it("Autokey shows where each key letter comes from", () => {
    const { unmount } = view("autokey", "encrypt", 0);
    expect(screen.getByRole("status")).toHaveTextContent(/key from primer/i);
    unmount();
    view("autokey", "encrypt", 8);
    expect(screen.getByRole("status")).toHaveTextContent(/key from plaintext/i);
  });

  it("uses a minus sign when decrypting", () => {
    view("vigenere", "decrypt", 0);
    expect(screen.getByRole("status")).toHaveTextContent("L(11) − L(11) = 0 mod 26 = 0 → A");
  });

  it("only reveals key and output letters up to the current step", () => {
    const { container } = view("vigenere", "encrypt", 2);
    const columns = container.querySelectorAll("[aria-hidden='true'] .flex.gap-1 > div");
    expect(columns).toHaveLength(12);
    expect(columns[2].textContent).toBe("TMF");              // input T, key M, output F: reached
    expect(columns[3].textContent).toBe("A··");              // input A is known, key and output are not yet
  });

  it("draws the alphabet strip with input and result highlighted", () => {
    const { container } = view("caesar", "encrypt", 0);
    const marked = container.querySelectorAll("figure span.font-bold");
    expect(marked).toHaveLength(2);                          // H (input) and K (result)
  });
});

describe("Playfair", () => {
  it("shows the grid, the rule and the pair result", () => {
    view("playfair", "encrypt", 0);
    expect(screen.getByRole("status")).toHaveTextContent("IN");
    expect(screen.getByRole("status")).toHaveTextContent("GA");
    expect(screen.getByRole("status")).toHaveTextContent("Rectangle: swap columns");
    expect(screen.getAllByText("M").length).toBeGreaterThan(0);
  });

  it("lists the prepared pairs and marks progress", () => {
    view("playfair", "encrypt", 2);
    const pairs = within(screen.getByRole("list", { name: /letter pairs/i })).getAllByRole("listitem");
    expect(pairs).toHaveLength(6);
    expect(pairs[2]).toHaveAttribute("aria-current", "step");
    expect(pairs[0]).not.toHaveAttribute("aria-current");
  });

  it("explains the preparation (padding the final letter)", () => {
    view("playfair", "encrypt", 0);
    expect(screen.getByRole("list", { name: /preparation notes/i })).toHaveTextContent(/odd length|padded/i);
  });

  it("highlights input cells and result cells in the grid", () => {
    const { container } = view("playfair", "encrypt", 0);
    expect(container.querySelectorAll("div.inline-grid > span")).toHaveLength(25);
    expect(container.querySelectorAll("div.inline-grid > span.border-slate-900, div.inline-grid > span.dark\\:border-white").length).toBeGreaterThanOrEqual(2);
  });

  it("keeps the decryption badge and legend consistent with the actual direction", () => {
    view("playfair", "decrypt", 1);
    expect(screen.getByRole("status")).toHaveTextContent("Same row: shift left");
    expect(screen.getByText("Same column: shift up")).toBeInTheDocument();
    expect(screen.queryByText(/shift right|shift down/i)).not.toBeInTheDocument();
  });

  it("decrypt mode uses the opposite shifts", () => {
    const { unmount } = view("playfair", "decrypt", 0);
    const text = screen.getByRole("status").textContent!;
    expect(text).toMatch(/Pair 1 of 6/);
    unmount();
  });
});

describe("Hill", () => {
  it("shows the key matrix, the block vector and the calculation rows", () => {
    view("hill", "encrypt", 0);
    expect(screen.getByRole("img", { name: "Key matrix" })).toHaveTextContent("6");
    expect(screen.getByRole("img", { name: "Input block ATT" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /output block hak/i })).toBeInTheDocument();
    const rows = within(screen.getByRole("list", { name: /row calculations/i })).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("6×0 + 24×19 + 1×19 = 475 mod 26 = 7");
  });

  it("uses the inverse matrix when decrypting", () => {
    view("hill", "decrypt", 0);
    const working = screen.getByRole("status");
    expect(within(working).getByRole("img", { name: "Inverse key matrix" })).toBeInTheDocument();   // used for the calculation
    expect(within(working).queryByRole("img", { name: "Key matrix" })).not.toBeInTheDocument();
    expect(screen.getByText(/inverse key matrix, and the result/i)).toBeInTheDocument();
  });

  it("marks finished blocks with their result", () => {
    view("hill", "encrypt", 2);
    const blocks = within(screen.getByRole("list", { name: /^blocks$/i })).getAllByRole("listitem");
    expect(blocks).toHaveLength(4);
    expect(blocks[1]).toHaveTextContent("→");
    expect(blocks[3]).not.toHaveTextContent("→");           // not reached yet
  });

  it("offers the key details with the determinant", () => {
    view("hill", "encrypt", 0);
    expect(screen.getByText(/key details/i)).toBeInTheDocument();
    const meta = (trace("hill", "encrypt") as HillTrace).meta;
    expect(screen.getByText(new RegExp(`determinant mod 26 = ${meta.determinant_mod_26};`, "i"))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`its inverse is ${meta.determinant_inverse}`, "i"))).toBeInTheDocument();
  });
});

describe("Columnar transposition", () => {
  it("encryption: describes reading a column and shows the keyword with ranks", () => {
    view("transposition", "encrypt", 0);
    expect(screen.getByRole("status")).toHaveTextContent("Read column 5 (key letter A, rank 1) downwards: EVX");
    const table = screen.getByRole("table", { hidden: true });
    expect(within(table).getByText("Z")).toBeInTheDocument();
    expect(within(table).getByText("#1")).toBeInTheDocument();
    expect(within(table).getAllByRole("cell", { hidden: true })).toHaveLength(18);
  });

  it("encryption: lists the columns read so far", () => {
    view("transposition", "encrypt", 2);
    expect(screen.getByText(/columns read so far/i).parentElement).toHaveTextContent("EVX");
  });

  it("decryption: the grid fills up and shows empty cells until then", () => {
    const { container } = view("transposition", "decrypt", 0);
    expect(screen.getByRole("status")).toHaveTextContent(/Place EVX into column 5/);
    const cells = [...container.querySelectorAll("tbody td")].map((td) => td.textContent);
    expect(cells.filter((c) => c === "·")).toHaveLength(15);
    expect(cells.filter((c) => c !== "·")).toHaveLength(3);
    expect(screen.queryByText(/reading the grid row by row/i)).not.toBeInTheDocument();
  });

  it("decryption: reveals the result when the grid is complete", () => {
    const { container } = view("transposition", "decrypt", 5);
    expect([...container.querySelectorAll("tbody td")].some((td) => td.textContent === "·")).toBe(false);
    expect(screen.getByText(/reading the grid row by row/i).parentElement).toHaveTextContent("WEAREDISCOVEREDXXX");
  });

  it("mentions the padding that was added", () => {
    view("transposition", "encrypt", 0);
    expect(screen.getByRole("list", { name: /preparation notes/i })).toHaveTextContent(/padded/i);
  });
});

describe("robustness", () => {
  const all = ["caesar", "vigenere", "autokey", "playfair", "hill", "transposition"].flatMap((n) => [[n, "encrypt"], [n, "decrypt"]] as const);

  it.each(all)("%s/%s: every single step renders without errors", (name, mode) => {
    const t = trace(name, mode);
    for (let i = 0; i < t.steps.length; i++) {
      const { unmount } = render(<TraceView trace={t} index={i} />);
      expect(screen.getByRole("status")).toBeInTheDocument();
      unmount();
    }
  });
});
