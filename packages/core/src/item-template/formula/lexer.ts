// Tokenizér vzorce (navrh-p2b-sablony 5.2 bod 1): text → posloupnost tokenů (číslo, text, jméno, znak).
import { FormulaError } from './ast.ts';
import { MAX_FORMULA_LENGTH } from './limits.ts';

export type Token =
  | { readonly kind: 'num'; readonly value: number; readonly start: number; readonly end: number }
  | { readonly kind: 'str'; readonly value: string; readonly start: number; readonly end: number }
  | { readonly kind: 'name'; readonly value: string; readonly start: number; readonly end: number }
  | { readonly kind: 'op'; readonly value: string; readonly start: number; readonly end: number }
  | { readonly kind: 'end'; readonly value: ''; readonly start: number; readonly end: number };

/** Znaky operátorů; delší dřív (`<=` před `<`). Zápisy `−`, `==`, `!=`, `≤`, `≥`, `≠` se sjednotí. */
const OPERATORS: readonly (readonly [string, string])[] = [
  ['<=', '<='],
  ['>=', '>='],
  ['<>', '<>'],
  ['!=', '<>'],
  ['==', '='],
  ['≤', '<='],
  ['≥', '>='],
  ['≠', '<>'],
  ['−', '-'],
  ['+', '+'],
  ['-', '-'],
  ['*', '*'],
  ['/', '/'],
  ['^', '^'],
  ['<', '<'],
  ['>', '>'],
  ['=', '='],
  ['(', '('],
  [')', ')'],
  [',', ','],
];

/** Uvozovky textu: začátek → konec. */
const QUOTES: Readonly<Record<string, string>> = { '"': '"', "'": "'", '„': '“', '“': '”' };

const NAME_START = /[\p{L}_]/u;
const NAME_PART = /[\p{L}\p{N}_]/u;
const NUMBER = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/;

function readString(text: string, start: number, close: string): Token {
  const end = text.indexOf(close, start + 1);
  if (end < 0) throw new FormulaError('neukončený text – chybí uvozovka', { start, end: text.length });
  return { kind: 'str', value: text.slice(start + 1, end), start, end: end + 1 };
}

function readName(text: string, start: number): Token {
  let end = start + 1;
  while (end < text.length && NAME_PART.test(text.charAt(end))) end++;
  return { kind: 'name', value: text.slice(start, end), start, end };
}

function readOperator(text: string, start: number): Token {
  for (const [written, op] of OPERATORS) {
    if (text.startsWith(written, start)) {
      return { kind: 'op', value: op, start, end: start + written.length };
    }
  }
  throw new FormulaError(`nečekaný znak „${text[start]}“`, { start, end: start + 1 });
}

function readToken(text: string, at: number): Token {
  const ch = text.charAt(at);
  const num = NUMBER.exec(text.slice(at));
  if (num) return { kind: 'num', value: Number(num[0]), start: at, end: at + num[0].length };
  const close = QUOTES[ch];
  if (close) return readString(text, at, close);
  if (NAME_START.test(ch)) return readName(text, at);
  return readOperator(text, at);
}

/** Rozdělí vzorec na tokeny; poslední je vždy `end`. Hlídá délku vzorce. */
export function tokenize(text: string): Token[] {
  if (text.length > MAX_FORMULA_LENGTH) {
    throw new FormulaError(`vzorec je delší než ${MAX_FORMULA_LENGTH} znaků (${text.length})`, {
      start: MAX_FORMULA_LENGTH,
      end: text.length,
    });
  }
  const tokens: Token[] = [];
  let at = 0;
  while (at < text.length) {
    if (/\s/u.test(text.charAt(at))) {
      at++;
      continue;
    }
    const token = readToken(text, at);
    tokens.push(token);
    at = token.end;
  }
  tokens.push({ kind: 'end', value: '', start: text.length, end: text.length });
  return tokens;
}
