import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import CipherChainBuilder from "./CipherChainBuilder";
import { createItem, type ChainItem } from "../lib/chain";
import { CONFIG } from "../test/fixtures";

function Harness({ initial, max = 10 }: { initial: string[]; max?: number }) {
  const [chain, setChain] = useState<ChainItem[]>(initial.map(createItem));
  return (
    <>
      <CipherChainBuilder ciphers={CONFIG.ciphers} value={chain} onChange={setChain} max={max} />
      <output data-testid="names">{chain.map((c) => c.name).join(",")}</output>
    </>
  );
}

const names = () => screen.getByTestId("names").textContent;

describe("CipherChainBuilder", () => {
  it("lists the steps in order, numbered", () => {
    render(<Harness initial={["vigenere", "hill"]} />);
    const items = within(screen.getByRole("list", { name: /cipher chain steps/i })).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("1");
    expect(items[0]).toHaveTextContent("Vigenère");
    expect(items[1]).toHaveTextContent("Hill");
  });

  it("only offers ciphers that work for files (no Caesar)", () => {
    render(<Harness initial={[]} />);
    const group = screen.getByRole("group", { name: /add a cipher/i });
    expect(within(group).getAllByRole("button")).toHaveLength(5);
    expect(within(group).queryByRole("button", { name: /caesar/i })).not.toBeInTheDocument();
  });

  it("adds ciphers, including the same cipher more than once", async () => {
    render(<Harness initial={[]} />);
    expect(screen.getByText(/no ciphers yet/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "+ Hill" }));
    await userEvent.click(screen.getByRole("button", { name: "+ Hill" }));
    await userEvent.click(screen.getByRole("button", { name: "+ Autokey" }));
    expect(names()).toBe("hill,hill,autokey");
  });

  it("reorders with the arrow buttons and disables impossible moves", async () => {
    render(<Harness initial={["vigenere", "hill", "autokey"]} />);
    expect(screen.getByRole("button", { name: "Move Vigenère up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Autokey down" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Move Hill up" }));
    expect(names()).toBe("hill,vigenere,autokey");
    await userEvent.click(screen.getByRole("button", { name: "Move Vigenère down" }));
    expect(names()).toBe("hill,autokey,vigenere");
  });

  it("removes a step", async () => {
    render(<Harness initial={["vigenere", "hill", "autokey"]} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Hill" }));
    expect(names()).toBe("vigenere,autokey");
  });

  it("stops adding at the maximum", async () => {
    render(<Harness initial={["hill", "hill"]} max={2} />);
    expect(screen.getByText(/maximum of 2 ciphers reached/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Playfair" })).toBeDisabled();
  });

  it("applies presets and clears", async () => {
    render(<Harness initial={["hill"]} />);
    await userEvent.click(screen.getByRole("button", { name: /all five/i }));
    expect(names()).toBe("vigenere,playfair,hill,autokey,transposition");
    await userEvent.click(screen.getByRole("button", { name: /recommended mix/i }));
    expect(names()).toBe("vigenere,hill,transposition");
    await userEvent.click(screen.getByRole("button", { name: /clear/i }));
    expect(names()).toBe("");
  });

  it("offers a drag handle for every step", () => {
    render(<Harness initial={["vigenere", "hill"]} />);
    expect(screen.getByRole("button", { name: /drag to reorder step 1: vigenère/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /drag to reorder step 2: hill/i })).toBeInTheDocument();
  });
});
