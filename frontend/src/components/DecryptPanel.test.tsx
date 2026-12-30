import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DecryptPanel from "./DecryptPanel";
import { ApiError, api } from "../lib/api";
import type { DownloadResult } from "../lib/types";
import { CONFIG, makeFile } from "../test/fixtures";

const RESULT: DownloadResult = {
  blob: new Blob(["ORIGINAL BYTES"]), filename: "photo.png", mime: "image/png", sequence: ["hill", "playfair"],
};
const INFO = { version: 1, sequence: ["hill", "playfair"], size_bytes: 300 };

beforeEach(() => vi.restoreAllMocks());

const submit = () => screen.getByRole("button", { name: /^decrypt file$/i });
const chooseFile = (f = makeFile("note.txt.clyr")) => userEvent.upload(screen.getByLabelText(/drag a file here/i), f);

describe("DecryptPanel", () => {
  it("reads the file header and shows which ciphers were used", async () => {
    const spy = vi.spyOn(api, "inspect").mockResolvedValue(INFO);
    render(<DecryptPanel config={CONFIG} />);
    const file = makeFile("note.txt.clyr");
    await chooseFile(file);
    expect(spy).toHaveBeenCalledWith(file);
    const box = await screen.findByTestId("inspect");
    expect(box).toHaveTextContent("CipherLayer header recognized");
    expect(box).toHaveTextContent("Hill → Playfair → AES-256-GCM");
  });

  it("rejects files that are not CipherLayer files and keeps decryption disabled", async () => {
    vi.spyOn(api, "inspect").mockRejectedValue(new ApiError(400, "invalid_file", "This is not a CipherLayer (.clyr) file."));
    render(<DecryptPanel config={CONFIG} />);
    await chooseFile(makeFile("holiday.jpg"));
    expect(await screen.findByRole("alert")).toHaveTextContent("not a CipherLayer");
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), "whatever123");
    expect(submit()).toBeDisabled();
  });

  it("needs both a valid file and a password", async () => {
    vi.spyOn(api, "inspect").mockResolvedValue(INFO);
    render(<DecryptPanel config={CONFIG} />);
    expect(submit()).toBeDisabled();
    await chooseFile();
    await screen.findByTestId("inspect");
    expect(submit()).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), "x");
    expect(submit()).toBeEnabled();
  });

  it("decrypts and offers the original file for download", async () => {
    vi.spyOn(api, "inspect").mockResolvedValue(INFO);
    const spy = vi.spyOn(api, "decrypt").mockResolvedValue(RESULT);
    render(<DecryptPanel config={CONFIG} />);
    const file = makeFile("photo.png.clyr");
    await chooseFile(file);
    await screen.findByTestId("inspect");
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), "correct horse");
    await userEvent.click(submit());

    expect(spy.mock.calls[0][0]).toBe(file);
    expect(spy.mock.calls[0][1]).toBe("correct horse");
    expect(await screen.findByText(/file decrypted/i)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /download photo\.png/i });
    expect(link).toHaveAttribute("download", "photo.png");
    expect(screen.getByText(/hill → playfair → aes-256-gcm/i)).toBeInTheDocument();
  });

  it("shows a clear message for a wrong password and keeps the form so the user can retry", async () => {
    vi.spyOn(api, "inspect").mockResolvedValue(INFO);
    vi.spyOn(api, "decrypt")
      .mockRejectedValueOnce(new ApiError(401, "decryption_failed", "Wrong password, or the file has been modified or corrupted."))
      .mockResolvedValueOnce(RESULT);
    render(<DecryptPanel config={CONFIG} />);
    await chooseFile();
    await screen.findByTestId("inspect");
    const pw = screen.getByLabelText("Password", { selector: "input" });
    await userEvent.type(pw, "wrong-one");
    await userEvent.click(submit());
    expect(await screen.findByRole("alert")).toHaveTextContent(/wrong password/i);

    await userEvent.clear(pw);
    await userEvent.type(pw, "right-one");
    await userEvent.click(submit());
    expect(await screen.findByText(/file decrypted/i)).toBeInTheDocument();
  });

  it("shows progress while decrypting", async () => {
    vi.spyOn(api, "inspect").mockResolvedValue(INFO);
    let progress!: (l: number, t: number) => void;
    vi.spyOn(api, "decrypt").mockImplementation((_f, _p, opts) => {
      progress = opts!.onUploadProgress!;
      return new Promise(() => {});
    });
    render(<DecryptPanel config={CONFIG} />);
    await chooseFile();
    await screen.findByTestId("inspect");
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), "pw");
    await userEvent.click(submit());
    act(() => progress(1, 4));
    expect(screen.getByText("Uploading… 25%")).toBeInTheDocument();
    act(() => progress(4, 4));
    expect(screen.getByText(/processing on the server/i)).toBeInTheDocument();
  });

  it("ignores an outdated header lookup if the user picks another file quickly", async () => {
    let first!: (v: typeof INFO) => void;
    vi.spyOn(api, "inspect")
      .mockImplementationOnce(() => new Promise((r) => (first = r)))
      .mockResolvedValueOnce({ ...INFO, sequence: ["autokey"] });
    render(<DecryptPanel config={CONFIG} />);
    await chooseFile(makeFile("a.clyr"));
    await userEvent.click(screen.getByRole("button", { name: /remove a\.clyr/i }));
    await chooseFile(makeFile("b.clyr"));
    expect(await screen.findByTestId("inspect")).toHaveTextContent("Autokey");
    await act(async () => first(INFO));                     // the old answer arrives late
    expect(screen.getByTestId("inspect")).toHaveTextContent("Autokey");
    expect(screen.getByTestId("inspect")).not.toHaveTextContent("Playfair");
  });
});
