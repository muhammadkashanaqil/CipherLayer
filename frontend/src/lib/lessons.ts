import { EXAMPLES } from "./trace";

export const lessons = [
  { id: "vigenere", name: "Vigenère", unit: "Repeating keyword", output: "LXFOPVEFRNHR",
    how: "Repeat the keyword until every message letter has a partner. Each pair gives one output letter. The same letter can move by different amounts.",
    example: "With LEMON, the first A moves by L (11 places) to L. The second letter T moves by E (4 places) to X.",
    preparation: "Each input letter produces one output letter. The keyword starts again whenever it ends." },
  { id: "playfair", name: "Playfair", unit: "Pairs in a grid", output: "GATLMZCLRQXA",
    how: "Build a 5 × 5 alphabet grid from a keyword. Work with letter pairs. The position of each pair determines the rule for that step.",
    example: "With MONARCHY, the first pair IN occupies opposite corners of a rectangle. Reading the other corners gives GA.",
    preparation: "I and J share a cell. Repeated letters in a pair and an unpaired final letter may require filler letters. Decryption keeps the prepared pairs." },
  { id: "hill", name: "Hill", unit: "Matrix multiplication", output: "HAKGCCRWEVOX",
    how: "Group letters into blocks. Represent each letter by a number from 0 to 25. Multiply each block by a key matrix and reduce the results modulo 26.",
    example: "The nine-letter key below forms a 3 × 3 matrix. With that matrix the block ATT becomes HAK. The inverse matrix restores ATT.",
    preparation: "This example uses three-letter blocks. The final block receives padding when it is short. The text exercise retains any padding." },
  { id: "autokey", name: "Autokey", unit: "A starting keyword", output: "QNXEPVYTWTWP",
    how: "Begin with a short keyword called a primer. Once the primer ends, the message itself supplies the remaining letters for the key stream.",
    example: "QUEENLY covers seven positions. The eighth position uses the initial A of ATTACKATDAWN. During decryption the first seven letters are already available by then.",
    preparation: "No extra letters are required. The supplied primer starts both directions of the round trip." },
  { id: "transposition", name: "Columnar Transposition", unit: "Column order", output: "EVXACDESEROXDEXWIR",
    how: "Write the letters into rows under a keyword. Read the columns in the alphabetical order of the keyword letters. Each letter moves to a new position.",
    example: "ZEBRAS has six columns. The first column read is the one under A, which contains EVX in this example.",
    preparation: "The example fills a rectangular grid. The last row can receive extra X characters. These remain visible when the grid is read back." },
  { id: "caesar", name: "Caesar", unit: "Fixed alphabet shift", output: "KHOORZRUOG",
    how: "Move every letter forward by the same number of positions. After Z the alphabet continues at A. Moving back by the supplied amount reverses the operation.",
    example: "With a shift of 3, H becomes K and E becomes H. The word HELLO becomes KHOOR.",
    preparation: "The exercise uses one letter at a time and adds no padding. Caesar is available only for classroom examples." },
].map(item => ({ ...item, ...EXAMPLES[item.id] }));

export type Lesson = typeof lessons[number];

export function getLesson(id: string | null) {
  return lessons.find(item => item.id === id) ?? lessons[0];
}
