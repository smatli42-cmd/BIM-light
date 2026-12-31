// Výpočet napsaný do číselného pole (návrhy 12-30 A9): + − * / a závorky, desetinná čárka i tečka, mezery navíc.
import { parseNumber } from './tracker.ts';

/** Znaky, které z čísla dělají výpočet (× ÷ a dlouhé minus kvůli vloženému textu). */
export const MATH_CHARS = /[-+*/()×÷−]/;

type Tokens = string[];

/** Číslo, závorka, nebo znaménko před ním. */
function factor(t: Tokens): number {
  const x = t.shift();
  if (x === '-') return -factor(t);
  if (x === '+') return factor(t);
  if (x !== '(') return x === undefined ? Number.NaN : parseNumber(x);
  const v = sum(t);
  return t.shift() === ')' ? v : Number.NaN;
}

function product(t: Tokens): number {
  let v = factor(t);
  while (t[0] === '*' || t[0] === '/') v = t.shift() === '*' ? v * factor(t) : v / factor(t);
  return v;
}

function sum(t: Tokens): number {
  let v = product(t);
  while (t[0] === '+' || t[0] === '-') v = t.shift() === '+' ? v + product(t) : v - product(t);
  return v;
}

/** Číslo nebo výpočet z pole; NaN = nejde přečíst nebo spočítat (dělení nulou, nedopsaný výraz). */
export function calcNumber(text: string): number {
  const plain = text.replace(/\s/g, '').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
  const one = parseNumber(plain);
  if (Number.isFinite(one)) return one;
  const tokens = plain.match(/[-+*/()]|[\d.,]+|./g) ?? [];
  const v = sum(tokens);
  if (tokens.length || !Number.isFinite(v)) return Number.NaN;
  // 0,1 + 0,2 = 0,3: bez zbytku dvojkové soustavy.
  return Number(v.toPrecision(12));
}
