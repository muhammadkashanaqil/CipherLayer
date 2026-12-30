import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, parseContentDisposition } from "./api";

/** Minimal stand-in for XMLHttpRequest so uploads can be driven step by step. */
class FakeXHR {
  static last: FakeXHR;
  upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;
  responseType = "";
  timeout = 0;
  status = 0;
  response: Blob | null = null;
  method = "";
  url = "";
  body: FormData | null = null;
  aborted = false;
  headers: Record<string, string> = {};

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  send(body: FormData) {
    this.body = body;
    FakeXHR.last = this;
  }
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
  getResponseHeader(name: string) {
    return this.headers[name.toLowerCase()] ?? null;
  }
  respond(status: number, body: Blob | string, headers: Record<string, string> = {}) {
    this.status = status;
    this.response = typeof body === "string" ? new Blob([body]) : body;
    this.headers = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    this.onload?.();
  }
}

beforeEach(() => vi.stubGlobal("XMLHttpRequest", FakeXHR));
afterEach(() => vi.unstubAllGlobals());

const file = new File(["hello"], "note.txt", { type: "text/plain" });

describe("parseContentDisposition", () => {
  it("prefers the UTF-8 filename", () => {
    const h = `attachment; filename="Resume.pdf"; filename*=UTF-8''R%C3%A9sum%C3%A9%20%E7%AE%80%E5%8E%86.pdf`;
    expect(parseContentDisposition(h)).toBe("Résumé 简历.pdf");
  });
  it("falls back to the plain filename", () => {
    expect(parseContentDisposition('attachment; filename="photo.png.clyr"')).toBe("photo.png.clyr");
  });
  it("returns null when there is nothing to read", () => {
    expect(parseContentDisposition(null)).toBeNull();
    expect(parseContentDisposition("inline")).toBeNull();
  });
});

describe("api.encrypt", () => {
  it("sends the file, password and sequence as multipart form data", async () => {
    const p = api.encrypt(file, "correct horse", ["hill", "vigenere"]);
    const x = FakeXHR.last;
    expect(x.method).toBe("POST");
    expect(x.url).toBe("http://localhost:8000/api/encrypt");
    expect(x.responseType).toBe("blob");
    expect(x.body!.get("password")).toBe("correct horse");
    expect(x.body!.get("sequence")).toBe('["hill","vigenere"]');
    expect((x.body!.get("file") as File).name).toBe("note.txt");
    x.respond(200, "BYTES", {
      "Content-Disposition": `attachment; filename="note.txt.clyr"; filename*=UTF-8''note.txt.clyr`,
      "X-CipherLayer-Sequence": "hill,vigenere",
    });
    const res = await p;
    expect(res.filename).toBe("note.txt.clyr");
    expect(res.sequence).toEqual(["hill", "vigenere"]);
    expect(res.blob.size).toBe(5);
  });

  it("reports upload progress", async () => {
    const onUploadProgress = vi.fn();
    const p = api.encrypt(file, "correct horse", ["hill"], { onUploadProgress });
    FakeXHR.last.upload.onprogress!({ lengthComputable: true, loaded: 50, total: 100 });
    FakeXHR.last.upload.onprogress!({ lengthComputable: false, loaded: 1, total: 0 });   // ignored
    FakeXHR.last.respond(200, "x");
    await p;
    expect(onUploadProgress).toHaveBeenCalledTimes(1);
    expect(onUploadProgress).toHaveBeenCalledWith(50, 100);
  });

  it("falls back to a sensible filename and the requested sequence", async () => {
    const p = api.encrypt(file, "correct horse", ["playfair"]);
    FakeXHR.last.respond(200, "x");
    const res = await p;
    expect(res.filename).toBe("note.txt.clyr");
    expect(res.sequence).toEqual(["playfair"]);
  });

  it("turns server errors into ApiError with the backend's message and code", async () => {
    const p = api.encrypt(file, "short", ["hill"]);
    FakeXHR.last.respond(422, JSON.stringify({ detail: "Password must be at least 8 characters.", code: "invalid_input" }));
    await expect(p).rejects.toMatchObject({ status: 422, code: "invalid_input", message: "Password must be at least 8 characters." });
  });

  it("handles error bodies that are not JSON", async () => {
    const p = api.encrypt(file, "correct horse", ["hill"]);
    FakeXHR.last.respond(502, "<html>Bad gateway</html>");
    await expect(p).rejects.toMatchObject({ status: 502, code: "http_error" });
  });

  it("reports network failures and timeouts", async () => {
    const a = api.encrypt(file, "correct horse", ["hill"]);
    FakeXHR.last.onerror!();
    await expect(a).rejects.toMatchObject({ status: 0, code: "network_error" });

    const b = api.encrypt(file, "correct horse", ["hill"], { timeoutMs: 1234 });
    expect(FakeXHR.last.timeout).toBe(1234);
    FakeXHR.last.ontimeout!();
    await expect(b).rejects.toMatchObject({ status: 0, code: "timeout" });
  });

  it("can be cancelled with an AbortSignal", async () => {
    const controller = new AbortController();
    const p = api.encrypt(file, "correct horse", ["hill"], { signal: controller.signal });
    controller.abort();
    await expect(p).rejects.toMatchObject({ code: "aborted" });
    expect(FakeXHR.last.aborted).toBe(true);
  });

  it("does not even start when already cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    FakeXHR.last = undefined as never;
    await expect(api.encrypt(file, "correct horse", ["hill"], { signal: controller.signal })).rejects.toBeInstanceOf(ApiError);
    expect(FakeXHR.last).toBeUndefined();
  });
});

describe("api.decrypt", () => {
  it("returns the original file with its name, type and cipher chain", async () => {
    const p = api.decrypt(file, "correct horse");
    const x = FakeXHR.last;
    expect(x.url).toBe("http://localhost:8000/api/decrypt");
    expect(x.body!.get("sequence")).toBeNull();
    x.respond(200, "ORIGINAL", {
      "Content-Disposition": `attachment; filename="photo.png"; filename*=UTF-8''photo.png`,
      "X-CipherLayer-Mime": "image/png",
      "X-CipherLayer-Sequence": "hill,playfair",
    });
    const res = await p;
    expect(res).toMatchObject({ filename: "photo.png", mime: "image/png", sequence: ["hill", "playfair"] });
  });

  it("surfaces a wrong password as a 401 decryption_failed error", async () => {
    const p = api.decrypt(file, "wrong");
    FakeXHR.last.respond(401, JSON.stringify({ detail: "Wrong password, or the file has been modified or corrupted.", code: "decryption_failed" }));
    await expect(p).rejects.toMatchObject({ status: 401, code: "decryption_failed" });
  });
});

describe("api.inspect", () => {
  it("uploads only the first bytes of the file and parses the answer", async () => {
    const big = new File([new Uint8Array(50_000)], "big.clyr");
    const p = api.inspect(big);
    const x = FakeXHR.last;
    expect(x.url).toBe("http://localhost:8000/api/inspect");
    expect((x.body!.get("file") as File).size).toBe(256);
    x.respond(200, JSON.stringify({ version: 1, sequence: ["hill"], size_bytes: 256 }));
    expect((await p).sequence).toEqual(["hill"]);
  });

  it("reports files that are not CipherLayer files", async () => {
    const p = api.inspect(file);
    FakeXHR.last.respond(400, JSON.stringify({ detail: "This is not a CipherLayer (.clyr) file.", code: "invalid_file" }));
    await expect(p).rejects.toMatchObject({ status: 400, code: "invalid_file" });
  });
});
