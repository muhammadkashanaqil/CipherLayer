import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { ServerStatusProvider } from "../hooks/useServerStatus";
import { api, ApiError } from "../lib/api";
import type { Operation, UsageStatistics } from "../lib/types";
import { CONFIG, OK_HEALTH } from "../test/fixtures";
import { trace } from "../test/traces";
import { lessons } from "../lib/lessons";

function visit(path: string) {
  render(<MemoryRouter initialEntries={[path]}><ServerStatusProvider><App/></ServerStatusProvider></MemoryRouter>);
}
const summary: UsageStatistics = {
  enabled: true, total_operations: 14, success_rate: 0.8571, last_24h: 10, by_operation: { encrypt: 14 },
  avg_duration_ms: { encrypt: 10 }, errors_by_code: { invalid_input: 2 }, cipher_usage: { vigenere: 12 }, cipher_usage_note: "",
};
const expectedRate = new Intl.NumberFormat(undefined, {style:"percent", maximumFractionDigits:2}).format(0.8571);
const operations: Operation[] = [
  {time: "2026-12-28T00:00:00Z", operation: "encrypt", cipher_sequence: ["vigenere"], duration_ms: 0, success: true, file_size_bytes: 0, error_code:null},
  {time: "2026-12-27T00:00:00Z", operation: "decrypt", cipher_sequence: null, duration_ms: null, success: false, file_size_bytes: null, error_code:"invalid_file"},
];
beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, "health").mockResolvedValue(OK_HEALTH);
  vi.spyOn(api, "ciphers").mockResolvedValue(CONFIG);
  vi.spyOn(api, "activitySummary").mockResolvedValue(summary);
  vi.spyOn(api, "activityRecent").mockResolvedValue({enabled: true, operations});
});
const button = (name: string | RegExp) => screen.getByRole("button", {name});
const click = (name: string | RegExp) => userEvent.click(button(name));

describe("Learning and navigation", () => {
  it("reverses the process and keeps the authentication step before the classical steps", async () => {
    visit("/");
    const stages = screen.getByRole("list", {name:"File processing stages"});
    expect(stages.firstElementChild).toHaveTextContent("Original file");
    await click("Decryption");
    expect(stages.firstElementChild).toHaveTextContent("Encrypted file");
    expect(stages.children[1]).toHaveTextContent("Verify the tag");
    expect(stages.lastElementChild).toHaveTextContent("Original file");
    expect(screen.getByRole("link", {name:"Decrypt a file"})).toHaveAttribute("href","/encrypt?mode=decrypt");
  });
  it("opens the same example in the Visualizer", async () => {
    visit("/learn?cipher=hill");
    expect(screen.getByRole("heading", {name:"Hill"})).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", {name:"Open in Visualizer"}));
    expect(await screen.findByLabelText("Key")).toHaveValue("GYBNQKURP");
  });
  it("shows Caesar as classroom only, then opens the matching Lab", async () => {
    visit("/learn");
    await click(/Caesar/);
    expect(screen.getByText(/classroom only/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", {name:"Try in Cipher Lab"}));
    expect(screen.getByRole("heading", {name:"Caesar"})).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toHaveValue("HELLO WORLD");
  });
  it("scores the quiz and allows a fresh attempt", async () => {
    visit("/learn");
    for (const [i, pattern] of [/AES-256-GCM/, /Caesar/, /completed a pair/, /cipher sequence/, /Base64 encoding/].entries()) {
      const quiz = within(screen.getByRole("region", {name:"Check your understanding"}));
      await userEvent.click(quiz.getByRole("button", {name:pattern}));
      expect(quiz.getByRole("status")).toHaveTextContent("Correct");
      await click(i === 4 ? "See score" : "Next question");
    }
    expect(screen.getByRole("status")).toHaveTextContent("5 out of 5");
    await click("Try again");
    expect(screen.getByText("Question 1 of 5")).toBeInTheDocument();
  });
  it("makes the mobile menu dismissible with Escape", async () => {
    visit("/learn");
    await click("Toggle menu");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("navigation", { name: "Mobile" })).not.toBeInTheDocument();
    expect(button("Toggle menu")).toHaveFocus();
  });
  it("lets the keyboard switch the file mode", async () => {
    visit("/encrypt");
    await screen.findByRole("button", {name:"Encrypt file"});
    screen.getByRole("tab", {name:"Encrypt"}).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", {name:"Decrypt"})).toHaveFocus();
    expect(button("Decrypt file")).toBeInTheDocument();
  });
});

describe("Known-key lab", () => {
  it.each(lessons)("checks the supplied $id example in both directions", async lesson => {
    const enc = trace(lesson.id,"encrypt"), dec = trace(lesson.id,"decrypt");
    const run = vi.spyOn(api,"visualize").mockResolvedValueOnce(enc).mockResolvedValueOnce(dec);
    visit("/lab?cipher=" + lesson.id);
    expect(button("Run experiment")).toBeDisabled();
    await click(["playfair","transposition"].includes(lesson.id) ? "Different letters" : "Same letters");
    await click("Run experiment");
    expect(await screen.findByText("Correct prediction")).toBeInTheDocument();
    expect(enc.output).toBe(lesson.output);
    expect(run).toHaveBeenCalledTimes(2);
    expect(run).toHaveBeenLastCalledWith({ cipher:lesson.id, key:lesson.key, mode:"decrypt", text:enc.output });
    expect(screen.getByText("1 of 6 explored")).toBeInTheDocument();
    await click("Reset sample");
    expect(button("Run experiment")).toBeDisabled();
    expect(screen.queryByText("Correct prediction")).not.toBeInTheDocument();
  });
  it("enforces the input length and clears stale predictions", async () => {
    visit("/lab");
    await click("Same letters");
    const input=screen.getByLabelText("Message");
    fireEvent.change(input, {target:{value:"B".repeat(91)}});
    expect(screen.getByRole("alert")).toHaveTextContent("90 letters");
    expect(button("Same letters")).toHaveAttribute("aria-pressed","false");
    fireEvent.change(input,{target:{value:"123"}});
    await click("Different letters");
    expect(button("Run experiment")).toBeDisabled();
  });
  it("displays a failed second request without a false success", async () => {
    vi.spyOn(api,"visualize").mockResolvedValueOnce(trace("vigenere","encrypt")).mockRejectedValueOnce(new Error("Temporarily busy"));
    visit("/lab");
    await click("Same letters");
    await click("Run experiment");
    expect(await screen.findByRole("alert")).toHaveTextContent("Temporarily busy");
    expect(screen.getByText("0 of 6 explored")).toBeInTheDocument();
    expect(button("Run experiment")).toBeEnabled();
  });
});

describe("Activity", () => {
  it("shows aggregate rates, preserves zero values, and filters results", async () => {
    visit("/activity");
    expect(await screen.findByText(expectedRate)).toBeInTheDocument();
    expect(screen.getByText("0 B")).toBeInTheDocument();
    expect(screen.getByText("0 ms")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Filter recent operations"), "failure");
    expect(screen.queryByText("Success")).not.toBeInTheDocument();
    expect(screen.getByText("invalid file")).toBeInTheDocument();
    await click("Refresh");
    await waitFor(() => expect(api.activityRecent).toHaveBeenCalledTimes(2));
  });
  it("distinguishes a disabled database", async () => {
    vi.mocked(api.activitySummary).mockResolvedValue({enabled:false});
    vi.mocked(api.activityRecent).mockResolvedValue({enabled:false,operations:[]});
    visit("/activity");
    expect(await screen.findByText("Activity logging is disabled")).toBeInTheDocument();
    expect(screen.queryByText("Total operations")).not.toBeInTheDocument();
  });
  it("distinguishes an empty database", async () => {
    vi.mocked(api.activitySummary).mockResolvedValue({...summary,total_operations:0,success_rate:null,errors_by_code:{}});
    vi.mocked(api.activityRecent).mockResolvedValue({enabled:true, operations:[]});
    visit("/activity");
    expect(await screen.findByText(/No operations yet/)).toBeInTheDocument();
    expect(screen.getByText("Success rate").parentElement).toHaveTextContent("—");
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });
  it("keeps summary data if the recent request fails and retries", async () => {
    vi.mocked(api.activityRecent).mockRejectedValueOnce(new ApiError(503,"database_unavailable","Database offline"));
    visit("/activity");
    expect(await screen.findByRole("alert")).toHaveTextContent("Database offline");
    expect(screen.getByText(expectedRate)).toBeInTheDocument();
    await click("Retry");
    expect(await screen.findByText("Recent operations")).toBeInTheDocument();
  });
});
