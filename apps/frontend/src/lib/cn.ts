/**
 * Utilitário `cn` sem dependências NPM de `clsx` / `tailwind-merge`:
 * - evita falhas de resolve no Vite quando `node_modules` está incompleto (Docker/workspace).
 * - `cx`: composição de classes (subset compatível com clsx, MIT).
 * - `twMerge`: bundle oficial vendido em `src/vendor/tailwind-merge-bundle.mjs` (tailwind-merge MIT).
 */

import { twMerge } from "../vendor/tailwind-merge-bundle.mjs";

export type ClassValue =
  | ClassArray
  | ClassDictionary
  | string
  | number
  | bigint
  | boolean
  | null
  | undefined;

type ClassDictionary = Record<string, unknown>;
interface ClassArray extends Array<ClassValue> {}

/** Compõe valores em uma única string de classes (equivalente prático ao clsx). */
function cx(...inputs: ClassValue[]): string {
  let str = "";
  for (let i = 0; i < inputs.length; i++) {
    const segment = toVal(inputs[i]);
    if (segment) {
      str += (str && " ") + segment;
    }
  }
  return str;
}

function toVal(input: ClassValue): string {
  if (input == null || input === false) {
    return "";
  }
  if (typeof input === "string" || typeof input === "number" || typeof input === "bigint") {
    return String(input);
  }
  if (Array.isArray(input)) {
    let str = "";
    for (let i = 0; i < input.length; i++) {
      const inner = toVal(input[i] as ClassValue);
      if (inner) {
        str += (str && " ") + inner;
      }
    }
    return str;
  }
  if (typeof input === "object") {
    let str = "";
    for (const key of Object.keys(input as ClassDictionary)) {
      if ((input as ClassDictionary)[key]) {
        str += (str && " ") + key;
      }
    }
    return str;
  }
  return "";
}

export function cn(...inputs: ClassValue[]): string {
  return twMerge(cx(inputs));
}
