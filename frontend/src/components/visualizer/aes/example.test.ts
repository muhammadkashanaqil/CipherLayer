import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { byteCount, createSample, diagram, openSample } from "./example";
import { expandKey, traceBlock } from "./rounds";

const bytes = (s: string) => Uint8Array.from(s.match(/../g) ?? [], x => parseInt(x, 16));
const zeros = (n: number) => new Uint8Array(n);

describe("AES-256 classroom trace", () => {
  it("agrees with FIPS 197 AES-256 and displays 14 rounds, with no final MixColumns", () => {
    const key = Uint8Array.from({length: 32}, (_, i) => i);
    const keys = expandKey(key);
    expect(keys).toHaveLength(15);
    expect(keys[2]).toEqual(bytes("a573c29fa176c498a97fce93a572c09c"));
    expect(keys[14]).toEqual(bytes("24fc79ccbf0979e9371ac23c6d68de36"));
    const trace = traceBlock(bytes("00112233445566778899aabbccddeeff"), keys);
    expect(trace.frames).toHaveLength(56);
    expect(trace.frames[0].after).toEqual(bytes("00102030405060708090a0b0c0d0e0f0"));
    expect(trace.frames[1].after).toEqual(bytes("63cab7040953d051cd60e0e7ba70e18c"));
    expect(trace.frames[2].after).toEqual(bytes("6353e08c0960e104cd70b751bacad0e7"));
    expect(trace.frames[3].after).toEqual(bytes("5f72641557f5bc92f7be3b291db9f91a"));
    expect(trace.frames.filter(f => f.round === 14).map(f => f.op)).toEqual(["SubBytes","ShiftRows","AddRoundKey"]);
    expect(trace.output).toEqual(bytes("8ea2b7ca516745bfeafc49904b496089"));
  });

  it("matches the empty and one-block GCM AES-256 zero vectors", () => {
    const empty = diagram(zeros(32), zeros(12), zeros(0), zeros(0));
    expect(empty.tag).toEqual(bytes("530f8afbc74536b9a963b4f1c4cb738b"));
    const full = diagram(zeros(32), zeros(12), zeros(0), zeros(16));
    expect(full.cipher).toEqual(bytes("cea7403d4d606b6e074ec5d3baf39d18"));
    expect(full.tag).toEqual(bytes("d0d1c8a799996bf0265b98b5d48ab919"));
  });

  it("matches the AES-256 GCM example with 20 AAD bytes and a partial fourth block", () => {
    const s = diagram(bytes("feffe9928665731c6d6a8f9467308308".repeat(2)),
      bytes("cafebabefacedbaddecaf888"), bytes("feedfacedeadbeeffeedfacedeadbeefabaddad2"),
      bytes("d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a72" +
        "1c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b39"));
    expect(s.blocks).toHaveLength(4);
    expect(s.blocks[3].encrypted).toHaveLength(12);
    expect(s.cipher).toEqual(bytes("522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa" +
      "8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662"));
    expect(s.tag).toEqual(bytes("76fc6ece0f4e1768cddf8853bb2d551b"));
    expect(s.hash.rows.at(-1)?.block).toEqual(bytes("00000000000000a000000000000001e0"));
  });
});

describe("Browser verification", () => {
  beforeEach(async () => {
    const { webcrypto } = await vi.importActual<{webcrypto: Crypto}>("node:crypto");
    vi.stubGlobal("crypto", webcrypto);
  });
  afterEach(() => { vi.unstubAllGlobals(); });
  it.each(["A", "Hi Ali! لاہور 🔒", "x".repeat(16), "a".repeat(17), "b".repeat(64), "\uFEFFHi"])(
    "round-trips %s byte for byte using Web Crypto", async text => {
      const sample = await createSample(text, "H".repeat(32));
      expect(sample.cipher).toHaveLength(byteCount(text));
      expect(await openSample(sample)).toBe(text);
    });
  it("creates independent practice material and checks authentication", async () => {
    const first = await createSample("Hello", "");
    const next = await createSample("Hello", "");
    expect(first.key).not.toEqual(next.key);
    expect(first.nonce).not.toEqual(next.nonce);
    first.tag[0] ^= 1;
    await expect(openSample(first)).rejects.toThrow();
  });
  it("enforces classroom byte limits before creating the diagram", async () => {
    await expect(createSample("", "")).rejects.toThrow(/UTF-8/);
    await expect(createSample("🔑".repeat(17), "")).rejects.toThrow(/UTF-8/);
    await expect(createSample("Hi", "a".repeat(33))).rejects.toThrow(/UTF-8/);
  });
});
