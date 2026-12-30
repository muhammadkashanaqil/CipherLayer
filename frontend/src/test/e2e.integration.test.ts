/**
 * End-to-end: the real frontend API code talking to the real backend.
 * Start the backend first (`uvicorn app.main:app` in the backend folder), then `npm run test:integration`.
 */
import { describe, expect, it, vi } from "vitest";
import { ApiError, api } from "../lib/api";

function bytesOf(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer));
    r.onerror = () => reject(r.error);
    r.readAsArrayBuffer(blob);
  });
}

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 65536) crypto.getRandomValues(out.subarray(i, Math.min(n, i + 65536)));
  return out;
}

const PW = "correct horse battery staple";
const ALL = ["vigenere", "playfair", "hill", "autokey", "transposition"];
const asFile = (bytes: BlobPart, name: string, type = "application/octet-stream") => new File([bytes], name, { type });

describe("frontend <-> backend", () => {
  it("reaches the backend from the frontend origin (CORS) and loads ciphers", async () => {
    expect((await api.health()).status).toBe("ok");
    const { ciphers, limits } = await api.ciphers();
    expect(ciphers.filter((c) => c.file_mode).map((c) => c.name).sort()).toEqual([...ALL].sort());
    expect(limits.max_file_bytes).toBe(5 * 1024 * 1024);
  });

  it("encrypts and decrypts a text file, reporting upload progress", async () => {
    const onUploadProgress = vi.fn();
    const enc = await api.encrypt(asFile("hello from the browser", "note.txt", "text/plain"), PW, ["vigenere", "hill"], { onUploadProgress });
    expect(enc.filename).toBe("note.txt.clyr");
    expect(enc.sequence).toEqual(["vigenere", "hill"]);
    expect(onUploadProgress).toHaveBeenCalled();

    const dec = await api.decrypt(asFile(enc.blob, enc.filename), PW);
    expect(dec.filename).toBe("note.txt");
    expect(dec.mime).toBe("text/plain");
    expect(new TextDecoder().decode(await bytesOf(dec.blob))).toBe("hello from the browser");
  });

  it("round-trips 1 MB of random binary data through all five ciphers, byte for byte", async () => {
    const data = randomBytes(1024 * 1024);
    const enc = await api.encrypt(asFile(data as BlobPart, "photo.bin"), PW, ALL);
    expect(enc.sequence).toEqual(ALL);
    expect(enc.blob.size).toBeGreaterThan(data.length);
    const dec = await api.decrypt(asFile(enc.blob, enc.filename), PW);
    const out = await bytesOf(dec.blob);
    expect(out.length).toBe(data.length);
    expect(out.every((b, i) => b === data[i])).toBe(true);
  });

  it("keeps unicode filenames intact", async () => {
    const enc = await api.encrypt(asFile("pdf", "Résumé 简历.pdf", "application/pdf"), PW, ["playfair"]);
    expect(enc.filename).toBe("Résumé 简历.pdf.clyr");
    const dec = await api.decrypt(asFile(enc.blob, enc.filename), PW);
    expect(dec.filename).toBe("Résumé 简历.pdf");
    expect(dec.mime).toBe("application/pdf");
  });

  it("round-trips an empty file", async () => {
    const enc = await api.encrypt(asFile("", "empty.txt"), PW, ["autokey"]);
    const dec = await api.decrypt(asFile(enc.blob, enc.filename), PW);
    expect(dec.blob.size).toBe(0);
  });

  it("returns a 401 decryption_failed error for a wrong password", async () => {
    const enc = await api.encrypt(asFile("secret", "s.txt"), PW, ["hill"]);
    const err = await api.decrypt(asFile(enc.blob, enc.filename), "not the password").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 401, code: "decryption_failed" });
    expect(err.message).toMatch(/wrong password/i);
  });

  it("rejects a tampered file", async () => {
    const enc = await api.encrypt(asFile("secret", "s.txt"), PW, ["hill"]);
    const bytes = await bytesOf(enc.blob);
    bytes[bytes.length - 1] ^= 1;
    await expect(api.decrypt(asFile(bytes as BlobPart, "t.clyr"), PW)).rejects.toMatchObject({ status: 401 });
  });

  it("inspects the header by uploading only the first bytes", async () => {
    const enc = await api.encrypt(asFile(randomBytes(200_000) as BlobPart, "big.bin"), PW, ["playfair", "transposition", "hill"]);
    const info = await api.inspect(asFile(enc.blob, enc.filename));
    expect(info.sequence).toEqual(["playfair", "transposition", "hill"]);
    await expect(api.inspect(asFile("this is not a clyr file, just some text padding padding padding padding padding", "x.txt")))
      .rejects.toMatchObject({ status: 400, code: "invalid_file" });
  });

  it("surfaces the backend's validation messages", async () => {
    await expect(api.encrypt(asFile("x", "x.txt"), "short", ["hill"])).rejects.toMatchObject({ status: 422, code: "invalid_input" });
    await expect(api.encrypt(asFile("x", "x.txt"), PW, [])).rejects.toMatchObject({ status: 422 });
    await expect(api.encrypt(asFile("x", "x.txt"), PW, ["caesar"])).rejects.toMatchObject({ status: 422 });
  });

  it("refuses files over 5 MB", async () => {
    await expect(api.encrypt(asFile(new Uint8Array(5 * 1024 * 1024 + 1) as BlobPart, "huge.bin"), PW, ["vigenere"]))
      .rejects.toMatchObject({ status: 413, code: "file_too_large" });
  });
});

describe("visualizer API (real traces)", () => {
  const CASES = [
    ["caesar", "3", "HELLO WORLD"],
    ["vigenere", "LEMON", "ATTACK AT DAWN"],
    ["autokey", "QUEENLY", "ATTACK AT DAWN"],
    ["playfair", "MONARCHY", "INSTRUMENTS"],
    ["hill", "GYBNQKURP", "ATTACK AT DAWN"],
    ["transposition", "ZEBRAS", "WE ARE DISCOVERED"],
  ] as const;

  // The shape each step must have: the keys the UI reads.
  const STEP_KEYS: Record<string, string[]> = {
    caesar: ["index", "input_char", "input_value", "key_char", "key_value", "operation", "output_value", "output_char"],
    vigenere: ["index", "input_char", "input_value", "key_char", "key_value", "operation", "output_value", "output_char"],
    autokey: ["index", "input_char", "input_value", "key_char", "key_value", "operation", "output_value", "output_char", "key_source"],
    playfair: ["pair_index", "input_pair", "positions", "rule", "explanation", "output_pair"],
    hill: ["block_index", "input_chars", "input_vector", "computations", "output_vector", "output_chars"],
    transposition: ["step", "column_index", "rank", "key_letter", "column_letters", "output_so_far"],
  };
  const META_KEYS: Record<string, string[]> = {
    caesar: ["shift"],
    vigenere: ["key_letters", "key_length", "repeated_key"],
    autokey: ["primer", "key_stream"],
    playfair: ["grid", "prepared_text", "digraphs", "notes"],
    hill: ["block_size", "matrix", "inverse_matrix", "determinant_mod_26", "determinant_inverse", "matrix_used", "notes"],
    transposition: ["keyword", "ranks", "column_order", "columns", "grid", "notes"],
  };

  it.each(CASES)("%s: encrypt then decrypt the result, with the shape the UI expects", async (cipher, key, text) => {
    const enc = await api.visualize({ cipher, text, key, mode: "encrypt" });
    expect(enc).toMatchObject({ cipher, mode: "encrypt", modulus: 26 });
    expect(enc.steps.length).toBeGreaterThan(0);
    for (const k of STEP_KEYS[cipher]) expect(enc.steps[0]).toHaveProperty(k);
    for (const k of META_KEYS[cipher]) expect(enc.meta).toHaveProperty(k);

    const dec = await api.visualize({ cipher, text: enc.output, key, mode: "decrypt" });
    expect(dec.mode).toBe("decrypt");
    expect(dec.input).toBe(enc.output);
    // Decrypting gives back what was encrypted. Playfair is the one exception by design: it returns the
    // PREPARED text (J merged into I, filler X added), which the encrypt trace reports as prepared_text.
    const expected = cipher === "playfair" ? (enc.meta as { prepared_text: string }).prepared_text : enc.input;
    expect(dec.output).toBe(expected);
  });

  it("returns the backend's validation messages", async () => {
    await expect(api.visualize({ cipher: "hill", text: "ABC", key: "AAAA", mode: "encrypt" })).rejects.toMatchObject({ status: 422, message: expect.stringMatching(/not invertible/i) });
    await expect(api.visualize({ cipher: "vigenere", text: "A".repeat(201), key: "K", mode: "encrypt" })).rejects.toMatchObject({ status: 422 });
    await expect(api.visualize({ cipher: "vigenere", text: "123", key: "K", mode: "encrypt" })).rejects.toMatchObject({ status: 422 });
    await expect(api.visualize({ cipher: "nope", text: "ABC", key: "K", mode: "encrypt" })).rejects.toMatchObject({ status: 422 });
    await expect(api.visualize({ cipher: "playfair", text: "ABC", key: "KEY", mode: "decrypt" })).rejects.toMatchObject({ status: 422 });   // odd length
  });
});

describe("Activity API", () => {
  it("returns a typed summary or an explicit disabled state", async () => {
    const summary = await api.activitySummary();
    expect(typeof summary.enabled).toBe("boolean");
    if (!summary.enabled) return;
    expect(summary.total_operations).toBeGreaterThanOrEqual(0);
    if (summary.success_rate !== null) {
      expect(summary.success_rate).toBeGreaterThanOrEqual(0);
      expect(summary.success_rate).toBeLessThanOrEqual(1);
    }
    for (const group of [summary.by_operation, summary.cipher_usage, summary.errors_by_code, summary.avg_duration_ms]) {
      expect(group).toBeTypeOf("object");
    }
  });

  it("returns a bounded recent list without file contents or passwords", async () => {
    const result = await api.activityRecent();
    expect(Array.isArray(result.operations)).toBe(true);
    expect(result.operations.length).toBeLessThanOrEqual(20);
    if (!result.enabled) expect(result.operations).toHaveLength(0);
    for (const row of result.operations) {
      expect(typeof row.success).toBe("boolean");
      expect(row.time).toBeTypeOf("string");
      for (const field of ["password","filename","contents","key"]) expect(row).not.toHaveProperty(field);
    }
  });
});
