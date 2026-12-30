import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, errorMessage, formatBytes, postJson, rawRequest } from "./api";

function mockFetch(impl: (url: string, init: RequestInit) => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(impl));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("api client", () => {
  it("returns parsed JSON for 2xx responses", async () => {
    mockFetch(async () => json({ status: "ok", service: "cipherlayer", version: "1.0.0" }));
    expect((await api.health()).status).toBe("ok");
  });

  it("calls the configured backend URL", async () => {
    const spy = vi.fn(async (_url: string, _init?: RequestInit) => json({ ciphers: [], limits: {} }));
    vi.stubGlobal("fetch", spy);
    await api.ciphers();
    expect(String(spy.mock.calls[0][0])).toMatch(/^http:\/\/localhost:8000\/api\/ciphers$/);
  });

  it("turns {detail, code} errors into ApiError", async () => {
    mockFetch(async () => json({ detail: "Wrong password, or the file has been modified or corrupted.", code: "decryption_failed" }, 401));
    const err = await rawRequest("/api/decrypt").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 401, code: "decryption_failed" });
    expect(err.message).toContain("Wrong password");
  });

  it("handles error responses that are not JSON", async () => {
    mockFetch(async () => new Response("<html>Bad gateway</html>", { status: 502 }));
    const err = await rawRequest("/api/health").catch((e) => e);
    expect(err).toMatchObject({ status: 502, code: "http_error" });
    expect(err.message).toContain("502");
  });

  it("reports unreachable servers as network_error", async () => {
    mockFetch(async () => {
      throw new TypeError("Failed to fetch");
    });
    const err = await rawRequest("/api/health").catch((e) => e);
    expect(err).toMatchObject({ status: 0, code: "network_error" });
  });

  it("aborts slow requests as timeout", async () => {
    mockFetch(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        }),
    );
    const err = await rawRequest("/api/health", { timeoutMs: 20 }).catch((e) => e);
    expect(err).toMatchObject({ status: 0, code: "timeout" });
  });

  it("postJson sends a JSON body with the right header", async () => {
    const spy = vi.fn(async (_url: string, _init?: RequestInit) => json({ ok: true }));
    vi.stubGlobal("fetch", spy);
    await postJson("/api/visualize", { cipher: "hill" });
    const init = spy.mock.calls[0][1]!;
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ cipher: "hill" }));
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });
});

describe("helpers", () => {
  it("formats byte sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("extracts error messages safely", () => {
    expect(errorMessage(new Error("boom"))).toBe("boom");
    expect(errorMessage("weird")).toBe("Something went wrong.");
  });
});
