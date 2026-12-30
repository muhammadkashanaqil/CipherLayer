// Real responses captured from POST /api/visualize (one encrypt and one decrypt trace per cipher).
// Used as test data so the tests exercise the exact shapes the backend produces.
import type { Trace } from "../lib/trace";

export const TRACES = {
 "caesar_encrypt": {
  "cipher": "caesar",
  "mode": "encrypt",
  "modulus": 26,
  "input": "HELLOWORLD",
  "output": "KHOORZRUOG",
  "key": {
   "raw": "3",
   "display": {
    "shift": 3,
    "letter": "D"
   }
  },
  "meta": {
   "shift": 3
  },
  "steps": [
   {
    "index": 0,
    "input_char": "H",
    "input_value": 7,
    "key_char": "D",
    "key_value": 3,
    "operation": "H(7) + D(3) = 10 mod 26 = 10 → K",
    "output_value": 10,
    "output_char": "K"
   },
   {
    "index": 1,
    "input_char": "E",
    "input_value": 4,
    "key_char": "D",
    "key_value": 3,
    "operation": "E(4) + D(3) = 7 mod 26 = 7 → H",
    "output_value": 7,
    "output_char": "H"
   },
   {
    "index": 2,
    "input_char": "L",
    "input_value": 11,
    "key_char": "D",
    "key_value": 3,
    "operation": "L(11) + D(3) = 14 mod 26 = 14 → O",
    "output_value": 14,
    "output_char": "O"
   },
   {
    "index": 3,
    "input_char": "L",
    "input_value": 11,
    "key_char": "D",
    "key_value": 3,
    "operation": "L(11) + D(3) = 14 mod 26 = 14 → O",
    "output_value": 14,
    "output_char": "O"
   },
   {
    "index": 4,
    "input_char": "O",
    "input_value": 14,
    "key_char": "D",
    "key_value": 3,
    "operation": "O(14) + D(3) = 17 mod 26 = 17 → R",
    "output_value": 17,
    "output_char": "R"
   },
   {
    "index": 5,
    "input_char": "W",
    "input_value": 22,
    "key_char": "D",
    "key_value": 3,
    "operation": "W(22) + D(3) = 25 mod 26 = 25 → Z",
    "output_value": 25,
    "output_char": "Z"
   },
   {
    "index": 6,
    "input_char": "O",
    "input_value": 14,
    "key_char": "D",
    "key_value": 3,
    "operation": "O(14) + D(3) = 17 mod 26 = 17 → R",
    "output_value": 17,
    "output_char": "R"
   },
   {
    "index": 7,
    "input_char": "R",
    "input_value": 17,
    "key_char": "D",
    "key_value": 3,
    "operation": "R(17) + D(3) = 20 mod 26 = 20 → U",
    "output_value": 20,
    "output_char": "U"
   },
   {
    "index": 8,
    "input_char": "L",
    "input_value": 11,
    "key_char": "D",
    "key_value": 3,
    "operation": "L(11) + D(3) = 14 mod 26 = 14 → O",
    "output_value": 14,
    "output_char": "O"
   },
   {
    "index": 9,
    "input_char": "D",
    "input_value": 3,
    "key_char": "D",
    "key_value": 3,
    "operation": "D(3) + D(3) = 6 mod 26 = 6 → G",
    "output_value": 6,
    "output_char": "G"
   }
  ]
 },
 "caesar_decrypt": {
  "cipher": "caesar",
  "mode": "decrypt",
  "modulus": 26,
  "input": "KHOORZRUOG",
  "output": "HELLOWORLD",
  "key": {
   "raw": "3",
   "display": {
    "shift": 3,
    "letter": "D"
   }
  },
  "meta": {
   "shift": 3
  },
  "steps": [
   {
    "index": 0,
    "input_char": "K",
    "input_value": 10,
    "key_char": "D",
    "key_value": 3,
    "operation": "K(10) − D(3) = 7 mod 26 = 7 → H",
    "output_value": 7,
    "output_char": "H"
   },
   {
    "index": 1,
    "input_char": "H",
    "input_value": 7,
    "key_char": "D",
    "key_value": 3,
    "operation": "H(7) − D(3) = 4 mod 26 = 4 → E",
    "output_value": 4,
    "output_char": "E"
   },
   {
    "index": 2,
    "input_char": "O",
    "input_value": 14,
    "key_char": "D",
    "key_value": 3,
    "operation": "O(14) − D(3) = 11 mod 26 = 11 → L",
    "output_value": 11,
    "output_char": "L"
   },
   {
    "index": 3,
    "input_char": "O",
    "input_value": 14,
    "key_char": "D",
    "key_value": 3,
    "operation": "O(14) − D(3) = 11 mod 26 = 11 → L",
    "output_value": 11,
    "output_char": "L"
   },
   {
    "index": 4,
    "input_char": "R",
    "input_value": 17,
    "key_char": "D",
    "key_value": 3,
    "operation": "R(17) − D(3) = 14 mod 26 = 14 → O",
    "output_value": 14,
    "output_char": "O"
   },
   {
    "index": 5,
    "input_char": "Z",
    "input_value": 25,
    "key_char": "D",
    "key_value": 3,
    "operation": "Z(25) − D(3) = 22 mod 26 = 22 → W",
    "output_value": 22,
    "output_char": "W"
   },
   {
    "index": 6,
    "input_char": "R",
    "input_value": 17,
    "key_char": "D",
    "key_value": 3,
    "operation": "R(17) − D(3) = 14 mod 26 = 14 → O",
    "output_value": 14,
    "output_char": "O"
   },
   {
    "index": 7,
    "input_char": "U",
    "input_value": 20,
    "key_char": "D",
    "key_value": 3,
    "operation": "U(20) − D(3) = 17 mod 26 = 17 → R",
    "output_value": 17,
    "output_char": "R"
   },
   {
    "index": 8,
    "input_char": "O",
    "input_value": 14,
    "key_char": "D",
    "key_value": 3,
    "operation": "O(14) − D(3) = 11 mod 26 = 11 → L",
    "output_value": 11,
    "output_char": "L"
   },
   {
    "index": 9,
    "input_char": "G",
    "input_value": 6,
    "key_char": "D",
    "key_value": 3,
    "operation": "G(6) − D(3) = 3 mod 26 = 3 → D",
    "output_value": 3,
    "output_char": "D"
   }
  ]
 },
 "vigenere_encrypt": {
  "cipher": "vigenere",
  "mode": "encrypt",
  "modulus": 26,
  "input": "ATTACKATDAWN",
  "output": "LXFOPVEFRNHR",
  "key": {
   "raw": "LEMON",
   "display": {
    "keyword": "LEMON",
    "length": 5
   }
  },
  "meta": {
   "key_letters": "LEMON",
   "key_length": 5,
   "repeated_key": "LEMONLEMONLE"
  },
  "steps": [
   {
    "index": 0,
    "input_char": "A",
    "input_value": 0,
    "key_char": "L",
    "key_value": 11,
    "operation": "A(0) + L(11) = 11 mod 26 = 11 → L",
    "output_value": 11,
    "output_char": "L"
   },
   {
    "index": 1,
    "input_char": "T",
    "input_value": 19,
    "key_char": "E",
    "key_value": 4,
    "operation": "T(19) + E(4) = 23 mod 26 = 23 → X",
    "output_value": 23,
    "output_char": "X"
   },
   {
    "index": 2,
    "input_char": "T",
    "input_value": 19,
    "key_char": "M",
    "key_value": 12,
    "operation": "T(19) + M(12) = 31 mod 26 = 5 → F",
    "output_value": 5,
    "output_char": "F"
   },
   {
    "index": 3,
    "input_char": "A",
    "input_value": 0,
    "key_char": "O",
    "key_value": 14,
    "operation": "A(0) + O(14) = 14 mod 26 = 14 → O",
    "output_value": 14,
    "output_char": "O"
   },
   {
    "index": 4,
    "input_char": "C",
    "input_value": 2,
    "key_char": "N",
    "key_value": 13,
    "operation": "C(2) + N(13) = 15 mod 26 = 15 → P",
    "output_value": 15,
    "output_char": "P"
   },
   {
    "index": 5,
    "input_char": "K",
    "input_value": 10,
    "key_char": "L",
    "key_value": 11,
    "operation": "K(10) + L(11) = 21 mod 26 = 21 → V",
    "output_value": 21,
    "output_char": "V"
   },
   {
    "index": 6,
    "input_char": "A",
    "input_value": 0,
    "key_char": "E",
    "key_value": 4,
    "operation": "A(0) + E(4) = 4 mod 26 = 4 → E",
    "output_value": 4,
    "output_char": "E"
   },
   {
    "index": 7,
    "input_char": "T",
    "input_value": 19,
    "key_char": "M",
    "key_value": 12,
    "operation": "T(19) + M(12) = 31 mod 26 = 5 → F",
    "output_value": 5,
    "output_char": "F"
   },
   {
    "index": 8,
    "input_char": "D",
    "input_value": 3,
    "key_char": "O",
    "key_value": 14,
    "operation": "D(3) + O(14) = 17 mod 26 = 17 → R",
    "output_value": 17,
    "output_char": "R"
   },
   {
    "index": 9,
    "input_char": "A",
    "input_value": 0,
    "key_char": "N",
    "key_value": 13,
    "operation": "A(0) + N(13) = 13 mod 26 = 13 → N",
    "output_value": 13,
    "output_char": "N"
   },
   {
    "index": 10,
    "input_char": "W",
    "input_value": 22,
    "key_char": "L",
    "key_value": 11,
    "operation": "W(22) + L(11) = 33 mod 26 = 7 → H",
    "output_value": 7,
    "output_char": "H"
   },
   {
    "index": 11,
    "input_char": "N",
    "input_value": 13,
    "key_char": "E",
    "key_value": 4,
    "operation": "N(13) + E(4) = 17 mod 26 = 17 → R",
    "output_value": 17,
    "output_char": "R"
   }
  ]
 },
 "vigenere_decrypt": {
  "cipher": "vigenere",
  "mode": "decrypt",
  "modulus": 26,
  "input": "LXFOPVEFRNHR",
  "output": "ATTACKATDAWN",
  "key": {
   "raw": "LEMON",
   "display": {
    "keyword": "LEMON",
    "length": 5
   }
  },
  "meta": {
   "key_letters": "LEMON",
   "key_length": 5,
   "repeated_key": "LEMONLEMONLE"
  },
  "steps": [
   {
    "index": 0,
    "input_char": "L",
    "input_value": 11,
    "key_char": "L",
    "key_value": 11,
    "operation": "L(11) − L(11) = 0 mod 26 = 0 → A",
    "output_value": 0,
    "output_char": "A"
   },
   {
    "index": 1,
    "input_char": "X",
    "input_value": 23,
    "key_char": "E",
    "key_value": 4,
    "operation": "X(23) − E(4) = 19 mod 26 = 19 → T",
    "output_value": 19,
    "output_char": "T"
   },
   {
    "index": 2,
    "input_char": "F",
    "input_value": 5,
    "key_char": "M",
    "key_value": 12,
    "operation": "F(5) − M(12) = -7 mod 26 = 19 → T",
    "output_value": 19,
    "output_char": "T"
   },
   {
    "index": 3,
    "input_char": "O",
    "input_value": 14,
    "key_char": "O",
    "key_value": 14,
    "operation": "O(14) − O(14) = 0 mod 26 = 0 → A",
    "output_value": 0,
    "output_char": "A"
   },
   {
    "index": 4,
    "input_char": "P",
    "input_value": 15,
    "key_char": "N",
    "key_value": 13,
    "operation": "P(15) − N(13) = 2 mod 26 = 2 → C",
    "output_value": 2,
    "output_char": "C"
   },
   {
    "index": 5,
    "input_char": "V",
    "input_value": 21,
    "key_char": "L",
    "key_value": 11,
    "operation": "V(21) − L(11) = 10 mod 26 = 10 → K",
    "output_value": 10,
    "output_char": "K"
   },
   {
    "index": 6,
    "input_char": "E",
    "input_value": 4,
    "key_char": "E",
    "key_value": 4,
    "operation": "E(4) − E(4) = 0 mod 26 = 0 → A",
    "output_value": 0,
    "output_char": "A"
   },
   {
    "index": 7,
    "input_char": "F",
    "input_value": 5,
    "key_char": "M",
    "key_value": 12,
    "operation": "F(5) − M(12) = -7 mod 26 = 19 → T",
    "output_value": 19,
    "output_char": "T"
   },
   {
    "index": 8,
    "input_char": "R",
    "input_value": 17,
    "key_char": "O",
    "key_value": 14,
    "operation": "R(17) − O(14) = 3 mod 26 = 3 → D",
    "output_value": 3,
    "output_char": "D"
   },
   {
    "index": 9,
    "input_char": "N",
    "input_value": 13,
    "key_char": "N",
    "key_value": 13,
    "operation": "N(13) − N(13) = 0 mod 26 = 0 → A",
    "output_value": 0,
    "output_char": "A"
   },
   {
    "index": 10,
    "input_char": "H",
    "input_value": 7,
    "key_char": "L",
    "key_value": 11,
    "operation": "H(7) − L(11) = -4 mod 26 = 22 → W",
    "output_value": 22,
    "output_char": "W"
   },
   {
    "index": 11,
    "input_char": "R",
    "input_value": 17,
    "key_char": "E",
    "key_value": 4,
    "operation": "R(17) − E(4) = 13 mod 26 = 13 → N",
    "output_value": 13,
    "output_char": "N"
   }
  ]
 },
 "autokey_encrypt": {
  "cipher": "autokey",
  "mode": "encrypt",
  "modulus": 26,
  "input": "ATTACKATDAWN",
  "output": "QNXEPVYTWTWP",
  "key": {
   "raw": "QUEENLY",
   "display": {
    "primer": "QUEENLY",
    "length": 7
   }
  },
  "meta": {
   "primer": "QUEENLY",
   "key_stream": "QUEENLYATTAC"
  },
  "steps": [
   {
    "index": 0,
    "input_char": "A",
    "input_value": 0,
    "key_char": "Q",
    "key_value": 16,
    "operation": "A(0) + Q(16) = 16 mod 26 = 16 → Q",
    "output_value": 16,
    "output_char": "Q",
    "key_source": "primer"
   },
   {
    "index": 1,
    "input_char": "T",
    "input_value": 19,
    "key_char": "U",
    "key_value": 20,
    "operation": "T(19) + U(20) = 39 mod 26 = 13 → N",
    "output_value": 13,
    "output_char": "N",
    "key_source": "primer"
   },
   {
    "index": 2,
    "input_char": "T",
    "input_value": 19,
    "key_char": "E",
    "key_value": 4,
    "operation": "T(19) + E(4) = 23 mod 26 = 23 → X",
    "output_value": 23,
    "output_char": "X",
    "key_source": "primer"
   },
   {
    "index": 3,
    "input_char": "A",
    "input_value": 0,
    "key_char": "E",
    "key_value": 4,
    "operation": "A(0) + E(4) = 4 mod 26 = 4 → E",
    "output_value": 4,
    "output_char": "E",
    "key_source": "primer"
   },
   {
    "index": 4,
    "input_char": "C",
    "input_value": 2,
    "key_char": "N",
    "key_value": 13,
    "operation": "C(2) + N(13) = 15 mod 26 = 15 → P",
    "output_value": 15,
    "output_char": "P",
    "key_source": "primer"
   },
   {
    "index": 5,
    "input_char": "K",
    "input_value": 10,
    "key_char": "L",
    "key_value": 11,
    "operation": "K(10) + L(11) = 21 mod 26 = 21 → V",
    "output_value": 21,
    "output_char": "V",
    "key_source": "primer"
   },
   {
    "index": 6,
    "input_char": "A",
    "input_value": 0,
    "key_char": "Y",
    "key_value": 24,
    "operation": "A(0) + Y(24) = 24 mod 26 = 24 → Y",
    "output_value": 24,
    "output_char": "Y",
    "key_source": "primer"
   },
   {
    "index": 7,
    "input_char": "T",
    "input_value": 19,
    "key_char": "A",
    "key_value": 0,
    "operation": "T(19) + A(0) = 19 mod 26 = 19 → T",
    "output_value": 19,
    "output_char": "T",
    "key_source": "plaintext"
   },
   {
    "index": 8,
    "input_char": "D",
    "input_value": 3,
    "key_char": "T",
    "key_value": 19,
    "operation": "D(3) + T(19) = 22 mod 26 = 22 → W",
    "output_value": 22,
    "output_char": "W",
    "key_source": "plaintext"
   },
   {
    "index": 9,
    "input_char": "A",
    "input_value": 0,
    "key_char": "T",
    "key_value": 19,
    "operation": "A(0) + T(19) = 19 mod 26 = 19 → T",
    "output_value": 19,
    "output_char": "T",
    "key_source": "plaintext"
   },
   {
    "index": 10,
    "input_char": "W",
    "input_value": 22,
    "key_char": "A",
    "key_value": 0,
    "operation": "W(22) + A(0) = 22 mod 26 = 22 → W",
    "output_value": 22,
    "output_char": "W",
    "key_source": "plaintext"
   },
   {
    "index": 11,
    "input_char": "N",
    "input_value": 13,
    "key_char": "C",
    "key_value": 2,
    "operation": "N(13) + C(2) = 15 mod 26 = 15 → P",
    "output_value": 15,
    "output_char": "P",
    "key_source": "plaintext"
   }
  ]
 },
 "autokey_decrypt": {
  "cipher": "autokey",
  "mode": "decrypt",
  "modulus": 26,
  "input": "QNXEPVYTWTWP",
  "output": "ATTACKATDAWN",
  "key": {
   "raw": "QUEENLY",
   "display": {
    "primer": "QUEENLY",
    "length": 7
   }
  },
  "meta": {
   "primer": "QUEENLY",
   "key_stream": "QUEENLYATTAC"
  },
  "steps": [
   {
    "index": 0,
    "input_char": "Q",
    "input_value": 16,
    "key_char": "Q",
    "key_value": 16,
    "operation": "Q(16) − Q(16) = 0 mod 26 = 0 → A",
    "output_value": 0,
    "output_char": "A",
    "key_source": "primer"
   },
   {
    "index": 1,
    "input_char": "N",
    "input_value": 13,
    "key_char": "U",
    "key_value": 20,
    "operation": "N(13) − U(20) = -7 mod 26 = 19 → T",
    "output_value": 19,
    "output_char": "T",
    "key_source": "primer"
   },
   {
    "index": 2,
    "input_char": "X",
    "input_value": 23,
    "key_char": "E",
    "key_value": 4,
    "operation": "X(23) − E(4) = 19 mod 26 = 19 → T",
    "output_value": 19,
    "output_char": "T",
    "key_source": "primer"
   },
   {
    "index": 3,
    "input_char": "E",
    "input_value": 4,
    "key_char": "E",
    "key_value": 4,
    "operation": "E(4) − E(4) = 0 mod 26 = 0 → A",
    "output_value": 0,
    "output_char": "A",
    "key_source": "primer"
   },
   {
    "index": 4,
    "input_char": "P",
    "input_value": 15,
    "key_char": "N",
    "key_value": 13,
    "operation": "P(15) − N(13) = 2 mod 26 = 2 → C",
    "output_value": 2,
    "output_char": "C",
    "key_source": "primer"
   },
   {
    "index": 5,
    "input_char": "V",
    "input_value": 21,
    "key_char": "L",
    "key_value": 11,
    "operation": "V(21) − L(11) = 10 mod 26 = 10 → K",
    "output_value": 10,
    "output_char": "K",
    "key_source": "primer"
   },
   {
    "index": 6,
    "input_char": "Y",
    "input_value": 24,
    "key_char": "Y",
    "key_value": 24,
    "operation": "Y(24) − Y(24) = 0 mod 26 = 0 → A",
    "output_value": 0,
    "output_char": "A",
    "key_source": "primer"
   },
   {
    "index": 7,
    "input_char": "T",
    "input_value": 19,
    "key_char": "A",
    "key_value": 0,
    "operation": "T(19) − A(0) = 19 mod 26 = 19 → T",
    "output_value": 19,
    "output_char": "T",
    "key_source": "plaintext"
   },
   {
    "index": 8,
    "input_char": "W",
    "input_value": 22,
    "key_char": "T",
    "key_value": 19,
    "operation": "W(22) − T(19) = 3 mod 26 = 3 → D",
    "output_value": 3,
    "output_char": "D",
    "key_source": "plaintext"
   },
   {
    "index": 9,
    "input_char": "T",
    "input_value": 19,
    "key_char": "T",
    "key_value": 19,
    "operation": "T(19) − T(19) = 0 mod 26 = 0 → A",
    "output_value": 0,
    "output_char": "A",
    "key_source": "plaintext"
   },
   {
    "index": 10,
    "input_char": "W",
    "input_value": 22,
    "key_char": "A",
    "key_value": 0,
    "operation": "W(22) − A(0) = 22 mod 26 = 22 → W",
    "output_value": 22,
    "output_char": "W",
    "key_source": "plaintext"
   },
   {
    "index": 11,
    "input_char": "P",
    "input_value": 15,
    "key_char": "C",
    "key_value": 2,
    "operation": "P(15) − C(2) = 13 mod 26 = 13 → N",
    "output_value": 13,
    "output_char": "N",
    "key_source": "plaintext"
   }
  ]
 },
 "playfair_encrypt": {
  "cipher": "playfair",
  "mode": "encrypt",
  "modulus": 26,
  "input": "INSTRUMENTS",
  "output": "GATLMZCLRQXA",
  "key": {
   "raw": "MONARCHY",
   "display": {
    "grid": [
     "MONAR",
     "CHYBD",
     "EFGIK",
     "LPQST",
     "UVWXZ"
    ]
   }
  },
  "meta": {
   "grid": [
    "MONAR",
    "CHYBD",
    "EFGIK",
    "LPQST",
    "UVWXZ"
   ],
   "prepared_text": "INSTRUMENTSX",
   "digraphs": [
    "IN",
    "ST",
    "RU",
    "ME",
    "NT",
    "SX"
   ],
   "notes": [
    "Odd length: padded the final letter with X."
   ]
  },
  "steps": [
   {
    "pair_index": 0,
    "input_pair": "IN",
    "positions": [
     [
      2,
      3
     ],
     [
      0,
      2
     ]
    ],
    "rule": "rectangle",
    "explanation": "IN: rectangle → swap columns: each letter takes the column of the other",
    "output_pair": "GA"
   },
   {
    "pair_index": 1,
    "input_pair": "ST",
    "positions": [
     [
      3,
      3
     ],
     [
      3,
      4
     ]
    ],
    "rule": "same row",
    "explanation": "ST: same row → shift each letter right by one",
    "output_pair": "TL"
   },
   {
    "pair_index": 2,
    "input_pair": "RU",
    "positions": [
     [
      0,
      4
     ],
     [
      4,
      0
     ]
    ],
    "rule": "rectangle",
    "explanation": "RU: rectangle → swap columns: each letter takes the column of the other",
    "output_pair": "MZ"
   },
   {
    "pair_index": 3,
    "input_pair": "ME",
    "positions": [
     [
      0,
      0
     ],
     [
      2,
      0
     ]
    ],
    "rule": "same column",
    "explanation": "ME: same column → shift each letter down by one",
    "output_pair": "CL"
   },
   {
    "pair_index": 4,
    "input_pair": "NT",
    "positions": [
     [
      0,
      2
     ],
     [
      3,
      4
     ]
    ],
    "rule": "rectangle",
    "explanation": "NT: rectangle → swap columns: each letter takes the column of the other",
    "output_pair": "RQ"
   },
   {
    "pair_index": 5,
    "input_pair": "SX",
    "positions": [
     [
      3,
      3
     ],
     [
      4,
      3
     ]
    ],
    "rule": "same column",
    "explanation": "SX: same column → shift each letter down by one",
    "output_pair": "XA"
   }
  ]
 },
 "playfair_decrypt": {
  "cipher": "playfair",
  "mode": "decrypt",
  "modulus": 26,
  "input": "GATLMZCLRQXA",
  "output": "INSTRUMENTSX",
  "key": {
   "raw": "MONARCHY",
   "display": {
    "grid": [
     "MONAR",
     "CHYBD",
     "EFGIK",
     "LPQST",
     "UVWXZ"
    ]
   }
  },
  "meta": {
   "grid": [
    "MONAR",
    "CHYBD",
    "EFGIK",
    "LPQST",
    "UVWXZ"
   ],
   "prepared_text": "GATLMZCLRQXA",
   "digraphs": [
    "GA",
    "TL",
    "MZ",
    "CL",
    "RQ",
    "XA"
   ],
   "notes": []
  },
  "steps": [
   {
    "pair_index": 0,
    "input_pair": "GA",
    "positions": [
     [
      2,
      2
     ],
     [
      0,
      3
     ]
    ],
    "rule": "rectangle",
    "explanation": "GA: rectangle → swap columns: each letter takes the column of the other",
    "output_pair": "IN"
   },
   {
    "pair_index": 1,
    "input_pair": "TL",
    "positions": [
     [
      3,
      4
     ],
     [
      3,
      0
     ]
    ],
    "rule": "same row",
    "explanation": "TL: same row → shift each letter left by one",
    "output_pair": "ST"
   },
   {
    "pair_index": 2,
    "input_pair": "MZ",
    "positions": [
     [
      0,
      0
     ],
     [
      4,
      4
     ]
    ],
    "rule": "rectangle",
    "explanation": "MZ: rectangle → swap columns: each letter takes the column of the other",
    "output_pair": "RU"
   },
   {
    "pair_index": 3,
    "input_pair": "CL",
    "positions": [
     [
      1,
      0
     ],
     [
      3,
      0
     ]
    ],
    "rule": "same column",
    "explanation": "CL: same column → shift each letter up by one",
    "output_pair": "ME"
   },
   {
    "pair_index": 4,
    "input_pair": "RQ",
    "positions": [
     [
      0,
      4
     ],
     [
      3,
      2
     ]
    ],
    "rule": "rectangle",
    "explanation": "RQ: rectangle → swap columns: each letter takes the column of the other",
    "output_pair": "NT"
   },
   {
    "pair_index": 5,
    "input_pair": "XA",
    "positions": [
     [
      4,
      3
     ],
     [
      0,
      3
     ]
    ],
    "rule": "same column",
    "explanation": "XA: same column → shift each letter up by one",
    "output_pair": "SX"
   }
  ]
 },
 "hill_encrypt": {
  "cipher": "hill",
  "mode": "encrypt",
  "modulus": 26,
  "input": "ATTACKATDAWN",
  "output": "HAKGCCRWEVOX",
  "key": {
   "raw": "GYBNQKURP",
   "display": {
    "matrix": [
     [
      6,
      24,
      1
     ],
     [
      13,
      16,
      10
     ],
     [
      20,
      17,
      15
     ]
    ]
   }
  },
  "meta": {
   "block_size": 3,
   "matrix": [
    [
     6,
     24,
     1
    ],
    [
     13,
     16,
     10
    ],
    [
     20,
     17,
     15
    ]
   ],
   "inverse_matrix": [
    [
     8,
     5,
     10
    ],
    [
     21,
     8,
     21
    ],
    [
     21,
     12,
     8
    ]
   ],
   "determinant_mod_26": 25,
   "determinant_inverse": 25,
   "matrix_used": [
    [
     6,
     24,
     1
    ],
    [
     13,
     16,
     10
    ],
    [
     20,
     17,
     15
    ]
   ],
   "notes": []
  },
  "steps": [
   {
    "block_index": 0,
    "input_chars": "ATT",
    "input_vector": [
     0,
     19,
     19
    ],
    "computations": [
     "6×0 + 24×19 + 1×19 = 475 mod 26 = 7",
     "13×0 + 16×19 + 10×19 = 494 mod 26 = 0",
     "20×0 + 17×19 + 15×19 = 608 mod 26 = 10"
    ],
    "output_vector": [
     7,
     0,
     10
    ],
    "output_chars": "HAK"
   },
   {
    "block_index": 1,
    "input_chars": "ACK",
    "input_vector": [
     0,
     2,
     10
    ],
    "computations": [
     "6×0 + 24×2 + 1×10 = 58 mod 26 = 6",
     "13×0 + 16×2 + 10×10 = 132 mod 26 = 2",
     "20×0 + 17×2 + 15×10 = 184 mod 26 = 2"
    ],
    "output_vector": [
     6,
     2,
     2
    ],
    "output_chars": "GCC"
   },
   {
    "block_index": 2,
    "input_chars": "ATD",
    "input_vector": [
     0,
     19,
     3
    ],
    "computations": [
     "6×0 + 24×19 + 1×3 = 459 mod 26 = 17",
     "13×0 + 16×19 + 10×3 = 334 mod 26 = 22",
     "20×0 + 17×19 + 15×3 = 368 mod 26 = 4"
    ],
    "output_vector": [
     17,
     22,
     4
    ],
    "output_chars": "RWE"
   },
   {
    "block_index": 3,
    "input_chars": "AWN",
    "input_vector": [
     0,
     22,
     13
    ],
    "computations": [
     "6×0 + 24×22 + 1×13 = 541 mod 26 = 21",
     "13×0 + 16×22 + 10×13 = 482 mod 26 = 14",
     "20×0 + 17×22 + 15×13 = 569 mod 26 = 23"
    ],
    "output_vector": [
     21,
     14,
     23
    ],
    "output_chars": "VOX"
   }
  ]
 },
 "hill_decrypt": {
  "cipher": "hill",
  "mode": "decrypt",
  "modulus": 26,
  "input": "HAKGCCRWEVOX",
  "output": "ATTACKATDAWN",
  "key": {
   "raw": "GYBNQKURP",
   "display": {
    "matrix": [
     [
      6,
      24,
      1
     ],
     [
      13,
      16,
      10
     ],
     [
      20,
      17,
      15
     ]
    ]
   }
  },
  "meta": {
   "block_size": 3,
   "matrix": [
    [
     6,
     24,
     1
    ],
    [
     13,
     16,
     10
    ],
    [
     20,
     17,
     15
    ]
   ],
   "inverse_matrix": [
    [
     8,
     5,
     10
    ],
    [
     21,
     8,
     21
    ],
    [
     21,
     12,
     8
    ]
   ],
   "determinant_mod_26": 25,
   "determinant_inverse": 25,
   "matrix_used": [
    [
     8,
     5,
     10
    ],
    [
     21,
     8,
     21
    ],
    [
     21,
     12,
     8
    ]
   ],
   "notes": []
  },
  "steps": [
   {
    "block_index": 0,
    "input_chars": "HAK",
    "input_vector": [
     7,
     0,
     10
    ],
    "computations": [
     "8×7 + 5×0 + 10×10 = 156 mod 26 = 0",
     "21×7 + 8×0 + 21×10 = 357 mod 26 = 19",
     "21×7 + 12×0 + 8×10 = 227 mod 26 = 19"
    ],
    "output_vector": [
     0,
     19,
     19
    ],
    "output_chars": "ATT"
   },
   {
    "block_index": 1,
    "input_chars": "GCC",
    "input_vector": [
     6,
     2,
     2
    ],
    "computations": [
     "8×6 + 5×2 + 10×2 = 78 mod 26 = 0",
     "21×6 + 8×2 + 21×2 = 184 mod 26 = 2",
     "21×6 + 12×2 + 8×2 = 166 mod 26 = 10"
    ],
    "output_vector": [
     0,
     2,
     10
    ],
    "output_chars": "ACK"
   },
   {
    "block_index": 2,
    "input_chars": "RWE",
    "input_vector": [
     17,
     22,
     4
    ],
    "computations": [
     "8×17 + 5×22 + 10×4 = 286 mod 26 = 0",
     "21×17 + 8×22 + 21×4 = 617 mod 26 = 19",
     "21×17 + 12×22 + 8×4 = 653 mod 26 = 3"
    ],
    "output_vector": [
     0,
     19,
     3
    ],
    "output_chars": "ATD"
   },
   {
    "block_index": 3,
    "input_chars": "VOX",
    "input_vector": [
     21,
     14,
     23
    ],
    "computations": [
     "8×21 + 5×14 + 10×23 = 468 mod 26 = 0",
     "21×21 + 8×14 + 21×23 = 1036 mod 26 = 22",
     "21×21 + 12×14 + 8×23 = 793 mod 26 = 13"
    ],
    "output_vector": [
     0,
     22,
     13
    ],
    "output_chars": "AWN"
   }
  ]
 },
 "transposition_encrypt": {
  "cipher": "transposition",
  "mode": "encrypt",
  "modulus": 26,
  "input": "WEAREDISCOVEREDXXX",
  "output": "EVXACDESEROXDEXWIR",
  "key": {
   "raw": "ZEBRAS",
   "display": {
    "column_order": [
     4,
     2,
     1,
     3,
     5,
     0
    ],
    "ranks": [
     6,
     3,
     2,
     4,
     1,
     5
    ]
   }
  },
  "meta": {
   "keyword": "ZEBRAS",
   "ranks": [
    6,
    3,
    2,
    4,
    1,
    5
   ],
   "column_order": [
    4,
    2,
    1,
    3,
    5,
    0
   ],
   "columns": 6,
   "grid": [
    "WEARED",
    "ISCOVE",
    "REDXXX"
   ],
   "notes": [
    "Padded the text with 3×X to fill the last row."
   ]
  },
  "steps": [
   {
    "step": 1,
    "column_index": 4,
    "rank": 1,
    "key_letter": "A",
    "column_letters": "EVX",
    "output_so_far": "EVX"
   },
   {
    "step": 2,
    "column_index": 2,
    "rank": 2,
    "key_letter": "B",
    "column_letters": "ACD",
    "output_so_far": "EVXACD"
   },
   {
    "step": 3,
    "column_index": 1,
    "rank": 3,
    "key_letter": "E",
    "column_letters": "ESE",
    "output_so_far": "EVXACDESE"
   },
   {
    "step": 4,
    "column_index": 3,
    "rank": 4,
    "key_letter": "R",
    "column_letters": "ROX",
    "output_so_far": "EVXACDESEROX"
   },
   {
    "step": 5,
    "column_index": 5,
    "rank": 5,
    "key_letter": "S",
    "column_letters": "DEX",
    "output_so_far": "EVXACDESEROXDEX"
   },
   {
    "step": 6,
    "column_index": 0,
    "rank": 6,
    "key_letter": "Z",
    "column_letters": "WIR",
    "output_so_far": "EVXACDESEROXDEXWIR"
   }
  ]
 },
 "transposition_decrypt": {
  "cipher": "transposition",
  "mode": "decrypt",
  "modulus": 26,
  "input": "EVXACDESEROXDEXWIR",
  "output": "WEAREDISCOVEREDXXX",
  "key": {
   "raw": "ZEBRAS",
   "display": {
    "column_order": [
     4,
     2,
     1,
     3,
     5,
     0
    ],
    "ranks": [
     6,
     3,
     2,
     4,
     1,
     5
    ]
   }
  },
  "meta": {
   "keyword": "ZEBRAS",
   "ranks": [
    6,
    3,
    2,
    4,
    1,
    5
   ],
   "column_order": [
    4,
    2,
    1,
    3,
    5,
    0
   ],
   "columns": 6,
   "grid": [
    "WEARED",
    "ISCOVE",
    "REDXXX"
   ],
   "notes": []
  },
  "steps": [
   {
    "step": 1,
    "column_index": 4,
    "rank": 1,
    "key_letter": "A",
    "column_letters": "EVX",
    "output_so_far": "AAAAEAAAAAVAAAAAXA"
   },
   {
    "step": 2,
    "column_index": 2,
    "rank": 2,
    "key_letter": "B",
    "column_letters": "ACD",
    "output_so_far": "AAAAEAAACAVAAADAXA"
   },
   {
    "step": 3,
    "column_index": 1,
    "rank": 3,
    "key_letter": "E",
    "column_letters": "ESE",
    "output_so_far": "AEAAEAASCAVAAEDAXA"
   },
   {
    "step": 4,
    "column_index": 3,
    "rank": 4,
    "key_letter": "R",
    "column_letters": "ROX",
    "output_so_far": "AEAREAASCOVAAEDXXA"
   },
   {
    "step": 5,
    "column_index": 5,
    "rank": 5,
    "key_letter": "S",
    "column_letters": "DEX",
    "output_so_far": "AEAREDASCOVEAEDXXX"
   },
   {
    "step": 6,
    "column_index": 0,
    "rank": 6,
    "key_letter": "Z",
    "column_letters": "WIR",
    "output_so_far": "WEAREDISCOVEREDXXX"
   }
  ]
 }
} as unknown as Record<string, Trace>;

export const trace = (cipher: string, mode: "encrypt" | "decrypt"): Trace => TRACES[`${cipher}_${mode}`];
