import type { Cipher, CiphersResponse } from "../lib/types";

const c = (id: number, name: string, display_name: string, file_mode = true): Cipher => ({
  id, name, display_name, description: `${display_name} cipher`, key_help: `Key help for ${display_name}.`, file_mode,
});

export const CONFIG: CiphersResponse = {
  ciphers: [
    c(1, "vigenere", "Vigenère"),
    c(2, "playfair", "Playfair"),
    c(3, "hill", "Hill"),
    c(4, "autokey", "Autokey"),
    c(5, "transposition", "Columnar Transposition"),
    c(6, "caesar", "Caesar", false),
  ],
  limits: { max_file_bytes: 5 * 1024 * 1024, min_password_chars: 8, max_password_chars: 256, max_sequence: 10, max_trace_chars: 200 },
};

export function makeFile(name = "note.txt", content = "hello world", type = "text/plain"): File {
  return new File([content], name, { type });
}

export const OK_HEALTH = { status: "ok", service: "cipherlayer", version: "1.0.0" };
