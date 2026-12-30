// FIPS 197, AES-256 forward block visualization. State bytes are column-major.
// This intentionally exposes intermediate values for public classroom examples.
// Never use these tables or traces for file processing or real secret keys.
export type Bytes = Uint8Array<ArrayBuffer>;
export const hexByte = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
export const hex = (bytes: Bytes) => Array.from(bytes, hexByte).join(' ');
export const xor = (bytes: Bytes, mask: Bytes): Bytes => bytes.map((b, i) => b ^ mask[i]);

const box = (
  "637c777bf26b6fc53001672bfed7ab76" +
  "ca82c97dfa5947f0add4a2af9ca472c0" +
  "b7fd9326363ff7cc34a5e5f171d83115" +
  "04c723c31896059a071280e2eb27b275" +
  "09832c1a1b6e5aa0523bd6b329e32f84" +
  "53d100ed20fcb15b6acbbe394a4c58cf" +
  "d0efaafb434d338545f9027f503c9fa8" +
  "51a3408f929d38f5bcb6da2110fff3d2" +
  "cd0c13ec5f974417c4a77e3d645d1973" +
  "60814fdc222a908846eeb814de5e0bdb" +
  "e0323a0a4906245cc2d3ac629195e479" +
  "e7c8376d8dd54ea96c56f4ea657aae08" +
  "ba78252e1ca6b4c6e8dd741f4bbd8b8a" +
  "703eb5664803f60e613557b986c11d9e" +
  "e1f8981169d98e949b1e87e9ce5528df" +
  "8ca1890dbfe6426841992d0fb054bb16"
).match(/../g)!.map(pair => parseInt(pair, 16));

const twice = (n: number) => ((n << 1) & 255) ^ (n & 128 ? 0x1b : 0);

export function expandKey(key: Bytes): Bytes[] {
  if (key.length !== 32) throw new Error("Expected a 256-bit classroom key.");
  const expanded = new Uint8Array(240); // 60 words, four per round key
  expanded.set(key);
  let rcon = 1;
  for (let i = 8; i < 60; i++) {
    const prior = expanded.slice(4 * i - 4, 4 * i);
    if (i % 8 === 0) {
      prior.set([box[prior[1]] ^ rcon, box[prior[2]], box[prior[3]], box[prior[0]]]);
      rcon = twice(rcon);
    } else if (i % 8 === 4) {
      prior.set(prior.map(b => box[b]));
    }
    for (let j = 0; j < 4; j++) expanded[4 * i + j] = expanded[4 * (i - 8) + j] ^ prior[j];
  }
  return Array.from({ length: 15 }, (_, r) => expanded.slice(16 * r, 16 * r + 16));
}

export type Operation = "AddRoundKey" | "SubBytes" | "ShiftRows" | "MixColumns";
export interface Frame {
  round: number;
  op: Operation;
  before: Bytes;
  after: Bytes;
}

export function shiftSource(index: number) {
  return (index + 4 * (index % 4)) % 16;
}

// For each output byte take coefficients 02, 03, 01, 01 down the column,
// starting on that byte's row. Expose the four terms to the diagram.
export function columnTerms(state: Bytes, index: number) {
  const start = index - index % 4;
  const value = (offset: number) => state[start + ((index + offset) % 4)];
  return [twice(value(0)), twice(value(1)) ^ value(1), value(2), value(3)];
}

export function traceBlock(input: Bytes, keys: Bytes[]) {
  if (input.length !== 16 || keys.length !== 15) throw new Error("Invalid AES block or round keys.");
  const frames: Frame[] = [];
  let state = input;
  function step(round: number, op: Operation, after: Bytes) {
    frames.push({ round, op, before: state, after });
    state = after;
  }
  step(0, "AddRoundKey", xor(state, keys[0]));
  for (let r = 1; r <= 14; r++) {
    step(r, "SubBytes", state.map(b => box[b]));
    step(r, "ShiftRows", state.map((_, i) => state[shiftSource(i)]));
    if (r < 14) step(r, "MixColumns", state.map((_, i) => columnTerms(state, i).reduce((a, b) => a ^ b)));
    step(r, "AddRoundKey", xor(state, keys[r]));
  }
  return { frames, output: state };
}
