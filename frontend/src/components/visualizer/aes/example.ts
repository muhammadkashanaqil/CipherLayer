// Classroom layer only. Web Crypto seals and opens the sample. The diagram
// independently reconstructs the published AES-GCM operations for comparison.
import { expandKey, traceBlock, xor, type Bytes } from "./rounds";

export const MAX_MESSAGE = 64;
export const MAX_HEADER = 32;
const encode = (s: string) => new TextEncoder().encode(s);
export const byteCount = (s: string) => encode(s).length;
const equal = (a: Bytes, b: Bytes) => a.length === b.length && a.every((x, i) => x === b[i]);

function counter(nonce: Bytes, value: number) {
  const block = new Uint8Array(16);
  block.set(nonce);
  new DataView(block.buffer).setUint32(12, value);
  return block;
}

// SP 800-38D, Algorithm 1. Only for displaying the GHASH intermediate values.
function product(x: Bytes, h: Bytes) {
  const z = new Uint8Array(16);
  const v = h.slice();
  for (const byte of x) {
    for (let bit = 7; bit >= 0; bit--) {
      if (byte & (1 << bit)) for (let j = 0; j < 16; j++) z[j] ^= v[j];
      const low = v[15] & 1;
      for (let j = 15; j > 0; j--) v[j] = (v[j] >>> 1) | ((v[j - 1] & 1) << 7);
      v[0] = (v[0] >>> 1) ^ (low ? 0xe1 : 0);
    }
  }
  return z;
}

function traceHash(header: Bytes, ciphertext: Bytes, h: Bytes) {
  const rows: { label: string; block: Bytes; before: Bytes; result: Bytes }[] = [];
  let sum = new Uint8Array(16);
  function append(label: string, block: Bytes) {
    const before = sum;
    sum = product(xor(before, block), h);
    rows.push({ label, block, before, result: sum });
  }
  function addBlocks(label: string, bytes: Bytes) {
    for (let i = 0; i < bytes.length; i += 16) {
      const padded = new Uint8Array(16);
      padded.set(bytes.subarray(i, i + 16));
      append(label + " " + (1 + i / 16), padded);
    }
  }
  addBlocks("Header", header);
  addBlocks("Ciphertext", ciphertext);
  const lengths = new Uint8Array(16);
  const view = new DataView(lengths.buffer);
  view.setBigUint64(0, BigInt(header.length * 8));
  view.setBigUint64(8, BigInt(ciphertext.length * 8));
  append("Bit lengths", lengths);
  return { rows, sum };
}

export function diagram(key: Bytes, nonce: Bytes, header: Bytes, message: Bytes) {
  if (nonce.length !== 12 || message.length > MAX_MESSAGE || header.length > MAX_HEADER) {
    throw new Error("Invalid classroom sample size.");
  }
  const keys = expandKey(key);
  const h = traceBlock(new Uint8Array(16), keys);
  const j0 = counter(nonce, 1);
  const mask = traceBlock(j0, keys);
  const cipher = new Uint8Array(message.length);
  const blocks = Array.from({ length: Math.ceil(message.length / 16) }, (_, i) => {
    const input = counter(nonce, i + 2);
    const aes = traceBlock(input, keys);
    const plain = message.slice(16 * i, 16 * (i + 1));
    const encrypted = xor(plain, aes.output);
    cipher.set(encrypted, i * 16);
    return { input, aes, plain, encrypted };
  });
  const hash = traceHash(header, cipher, h.output);
  const tag = xor(hash.sum, mask.output);
  return { key, nonce, header, message, keys, h, j0, mask, cipher, blocks, hash, tag };
}

export type Sample = ReturnType<typeof diagram>;
const params = (s: Sample) => ({
  name: "AES-GCM", iv: s.nonce, additionalData: s.header, tagLength: 128,
});
const sampleKey = (s: Sample) =>
  crypto.subtle.importKey("raw", s.key, "AES-GCM", false, ["encrypt", "decrypt"]);
const packet = (s: Sample) => new Uint8Array([...s.cipher, ...s.tag]);

export async function createSample(text: string, header: string) {
  if (!globalThis.crypto?.subtle) throw new Error("Open the lesson over HTTPS or localhost to use Web Crypto.");
  if (!byteCount(text) || byteCount(text) > MAX_MESSAGE || byteCount(header) > MAX_HEADER) {
    throw new Error("Use 1–64 UTF-8 bytes of text and up to 32 bytes of header data.");
  }
  const sample = diagram(crypto.getRandomValues(new Uint8Array(32)),
    crypto.getRandomValues(new Uint8Array(12)), encode(header), encode(text));
  const sealed = await crypto.subtle.encrypt(params(sample), await sampleKey(sample), sample.message);
  if (!equal(new Uint8Array(sealed), packet(sample))) {
    throw new Error("The diagram did not match Web Crypto. No result was displayed.");
  }
  return sample;
}

// Never show a recovered message before the browser validates the full tag.
export async function openSample(sample: Sample) {
  const result = await crypto.subtle.decrypt(params(sample), await sampleKey(sample), packet(sample));
  const restored = new Uint8Array(result);
  if (!equal(restored, sample.message)) throw new Error("The recovered bytes did not match.");
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(restored);
}
