import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EncryptPanel from "./EncryptPanel";
import { ApiError, api } from "../lib/api";
import type { DownloadResult } from "../lib/types";
import { CONFIG, makeFile } from "../test/fixtures";

const PW = "correct horse battery";
const RESULT: DownloadResult = {
  blob: new Blob(["ENCRYPTED"]), filename: "note.txt.clyr", mime: "application/octet-stream",
  sequence: ["vigenere", "hill", "transposition"],
};

beforeEach(() => vi.restoreAllMocks());

const submit = () => screen.getByRole("button", { name: /^encrypt file$/i });

async function fill(file = makeFile(), password = PW, confirm = password) {
  await userEvent.upload(screen.getByLabelText(/drag a file here/i), file);
  await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), password);
  await userEvent.type(screen.getByLabelText("Confirm password"), confirm);
  return file;
}

describe("EncryptPanel: validation", () => {
  it("starts with the recommended chain and a disabled submit button", () => {
    render(<EncryptPanel config={CONFIG} />);
    const steps = within(screen.getByRole("list", { name: /cipher chain steps/i })).getAllByRole("listitem");
    expect(steps.map((s) => s.textContent)).toEqual([
      expect.stringContaining("Vigenère"), expect.stringContaining("Hill"), expect.stringContaining("Columnar Transposition"),
    ]);
    expect(submit()).toBeDisabled();
  });

  it("enables submit only when file, password, confirmation and chain are all valid", async () => {
    render(<EncryptPanel config={CONFIG} />);
    await userEvent.upload(screen.getByLabelText(/drag a file here/i), makeFile());
    expect(submit()).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), PW);
    expect(submit()).toBeDisabled();                       // not confirmed yet
    await userEvent.type(screen.getByLabelText("Confirm password"), PW);
    expect(submit()).toBeEnabled();
  });

  it("explains a too-short password and a mismatch", async () => {
    render(<EncryptPanel config={CONFIG} />);
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), "short");
    expect(screen.getByText(/use at least 8 characters/i, { selector: "p" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Confirm password"), "other");
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it("shows the strength meter as the user types", async () => {
    render(<EncryptPanel config={CONFIG} />);
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), "password");
    expect(screen.getByRole("meter", { name: /password strength/i })).toHaveAttribute("aria-valuetext", expect.stringMatching(/weak/i));
    await userEvent.clear(screen.getByLabelText("Password", { selector: "input" }));
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), "correct horse battery staple");
    expect(screen.getByRole("meter", { name: /password strength/i })).toHaveAttribute("aria-valuetext", "Strong");
  });

  it("can show and hide the password", async () => {
    render(<EncryptPanel config={CONFIG} />);
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: /show password/i }));
    expect(input).toHaveAttribute("type", "text");
  });

  it("rejects files over the size limit", async () => {
    render(<EncryptPanel config={CONFIG} />);
    const big = makeFile("big.bin");
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    await userEvent.upload(screen.getByLabelText(/drag a file here/i), big);
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), PW);
    await userEvent.type(screen.getByLabelText("Confirm password"), PW);
    expect(screen.getByRole("alert")).toHaveTextContent(/maximum is 5\.0 MB/i);
    expect(submit()).toBeDisabled();
  });

  it("requires at least one cipher", async () => {
    render(<EncryptPanel config={CONFIG} />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: /clear/i }));
    expect(screen.getByText(/add at least one cipher\.$/i, { selector: "p.text-red-700, p.dark\\:text-red-300" })).toBeInTheDocument();
    expect(submit()).toBeDisabled();
  });
});

describe("EncryptPanel: encrypting", () => {
  it("sends the file, password and chain, then offers the download", async () => {
    const spy = vi.spyOn(api, "encrypt").mockResolvedValue(RESULT);
    render(<EncryptPanel config={CONFIG} />);
    const file = await fill();
    await userEvent.click(screen.getByRole("button", { name: "Move Hill up" }));       // user customises the order
    await userEvent.click(submit());

    expect(spy).toHaveBeenCalledTimes(1);
    const [sentFile, sentPw, sentSeq] = spy.mock.calls[0];
    expect(sentFile).toBe(file);
    expect(sentPw).toBe(PW);
    expect(sentSeq).toEqual(["hill", "vigenere", "transposition"]);

    expect(await screen.findByText(/file encrypted/i)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /download note\.txt\.clyr/i });
    expect(link).toHaveAttribute("download", "note.txt.clyr");
    expect(link).toHaveAttribute("href", "blob:mock-url");
    expect(screen.getByText(/vigenère → hill → columnar transposition → aes-256-gcm/i)).toBeInTheDocument();
  });

  it("clears the password and file when starting over, but keeps the chosen chain", async () => {
    vi.spyOn(api, "encrypt").mockResolvedValue(RESULT);
    render(<EncryptPanel config={CONFIG} />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Remove Hill" }));
    await userEvent.click(submit());
    await userEvent.click(await screen.findByRole("button", { name: /encrypt another file/i }));
    expect(screen.getByLabelText("Password", { selector: "input" })).toHaveValue("");
    expect(screen.getByLabelText(/drag a file here/i)).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: /cipher chain steps/i })).getAllByRole("listitem")).toHaveLength(2);
  });

  it("shows upload progress, then 'processing', then the result", async () => {
    let finish!: (r: DownloadResult) => void;
    let progress!: (loaded: number, total: number) => void;
    vi.spyOn(api, "encrypt").mockImplementation((_f, _p, _s, opts) => {
      progress = opts!.onUploadProgress!;
      return new Promise((resolve) => (finish = resolve));
    });
    render(<EncryptPanel config={CONFIG} />);
    await fill();
    await userEvent.click(submit());

    expect(screen.getByRole("button", { name: /encrypting/i })).toBeDisabled();
    act(() => progress(50, 100));
    expect(screen.getByText("Uploading… 50%")).toBeInTheDocument();
    act(() => progress(100, 100));
    expect(screen.getByText(/processing on the server/i)).toBeInTheDocument();
    await act(async () => finish(RESULT));
    expect(await screen.findByText(/file encrypted/i)).toBeInTheDocument();
  });

  it("shows the server's message when encryption fails and lets the user try again", async () => {
    vi.spyOn(api, "encrypt").mockRejectedValueOnce(new ApiError(503, "server_busy", "The server is busy. Please try again in a moment.")).mockResolvedValueOnce(RESULT);
    render(<EncryptPanel config={CONFIG} />);
    await fill();
    await userEvent.click(submit());
    expect(await screen.findByRole("alert")).toHaveTextContent("The server is busy.");
    expect(submit()).toBeEnabled();                         // form is intact, nothing lost
    await userEvent.click(submit());
    expect(await screen.findByText(/file encrypted/i)).toBeInTheDocument();
  });

  it("cancels quietly without showing an error", async () => {
    vi.spyOn(api, "encrypt").mockImplementation(
      (_f, _p, _s, opts) =>
        new Promise((_resolve, reject) => {
          opts!.signal!.addEventListener("abort", () => reject(new ApiError(0, "aborted", "Cancelled.")));
        }),
    );
    render(<EncryptPanel config={CONFIG} />);
    await fill();
    await userEvent.click(submit());
    await userEvent.click(await screen.findByRole("button", { name: /^cancel$/i }));
    await waitFor(() => expect(submit()).toBeEnabled());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("never lets a second submit start while one is running", async () => {
    const spy = vi.spyOn(api, "encrypt").mockImplementation(() => new Promise(() => {}));
    render(<EncryptPanel config={CONFIG} />);
    await fill();
    await userEvent.click(submit());
    await userEvent.click(screen.getByRole("button", { name: /encrypting/i }));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
