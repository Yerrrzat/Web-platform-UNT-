import { randomInt } from "node:crypto";

/** Teacher classes: pure rules. */

/** No 0/O, 1/I/L: easy to read aloud and type from the board. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const JOIN_CODE_LENGTH = 6;

export function newJoinCode(random: (max: number) => number = randomInt): string {
  let code = "";
  for (let i = 0; i < JOIN_CODE_LENGTH; i++) code += ALPHABET[random(ALPHABET.length)];
  return code;
}

/** Accepts what students type: lower case, spaces, a dash. */
export function normalizeJoinCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== JOIN_CODE_LENGTH) return null;
  for (const ch of code) if (!ALPHABET.includes(ch)) return null;
  return code;
}

export function validClassName(name: string): string | null {
  const n = name.trim().replace(/\s+/g, " ");
  return n.length >= 2 && n.length <= 60 ? n : null;
}
