# CipherLayer `.clyr` file format (version 1)

## Pipeline
```
ENCRYPT  file bytes
          -> Base64 (padding '=' removed)  -> symbols 0..63
          -> Layer 1: classical ciphers in the user's order (mod 64 versions)
          -> plaintext_for_aes = meta_len(4, big-endian) | meta JSON | layer-1 output (ASCII)
          -> Layer 2: AES-256-GCM (header = AAD)
          -> header | ciphertext | 16-byte tag
DECRYPT  reverse of the above; AES-GCM tag is verified first.
```

## Header (authenticated, not encrypted)
| offset | size | field |
|---|---|---|
| 0 | 4 | magic `CLYR` |
| 4 | 1 | version (1) |
| 5 | 16 | scrypt salt (random per file) |
| 21 | 12 | AES-GCM nonce (random per file) |
| 33 | 1 | N = number of classical ciphers (1-10) |
| 34 | N | cipher ids: 1 Vigenère, 2 Playfair, 3 Hill, 4 Autokey, 5 Transposition |

## Metadata (inside the AES layer, JSON)
`filename`, `mime`, `size` (original bytes), `lengths` (symbol count before each classical step, used to remove padding on decryption).

## Key derivation
- master = scrypt(NFKC(password), salt, N=2^15, r=8, p=1) -> 32 bytes
- AES key = HKDF-SHA256(master, info="clyr/v1/aes-256-gcm") -> 32 bytes
- cipher i key material = HKDF-SHA256(master, info="clyr/v1/classical/<i>/<name>") -> 64 bytes,
  expanded deterministically into that cipher's key (Vigenère 16 symbols, Autokey 8-symbol primer,
  Hill 3x3 invertible matrix, Playfair 8x8 grid, Transposition 12-column permutation).

## Security notes (for the report / viva)
- Confidentiality and integrity come from AES-256-GCM. Layer 1 is educational and adds no proven security.
- The cipher list is public (Kerckhoffs's principle); only the password is secret.
- A wrong password and a modified file are indistinguishable by design (both fail the GCM tag).
- Fresh random salt and nonce per file; a new salt means a new AES key, so nonce reuse cannot occur.
- Filenames and types are encrypted. File size is not hidden (container size ~ 1.33 x file size).
- Files and passwords travel to the server over HTTPS and are never written to disk or logged.
