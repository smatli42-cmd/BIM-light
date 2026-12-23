// Výpočet vzorce procházením stromu (navrh-p2b-sablony 5.2 bod 3). Dělení nulou, odmocnina záporného čísla,
// NaN nebo nekonečno = česká chyba s místem, nikdy pád programu ani tichý NaN.
import { FormulaError, type FormulaNode, type FormulaValue, type Span } from './ast.ts';
import { FUNCTIONS, MathProblem } from './functions.ts';
import { didYouMean } from './names.ts';
import { parseFormula } from './parser.ts';

/** Hodnoty měr a vztahů podle jména (+ `i`, `n` v díle s kopiemi). */
export type FormulaScope = ReadonlyMap<string, FormulaValue>;

function finite(x: number, span: Span): number {
  if (!Number.isFinite(x)) throw new FormulaError('výsledek není konečné číslo', span);
  return x;
}

function num(v: FormulaValue, node: FormulaNode): number {
  if (typeof v === 'number') return v;
  throw new FormulaError(`text „${v}“ lze jen porovnat pomocí = nebo <>`, node);
}

function lookup(node: FormulaNode & { kind: 'name' }, scope: FormulaScope): FormulaValue {
  const v = scope.get(node.name);
  if (v !== undefined) return v;
  if (node.name.toLowerCase() === 'pi') return Math.PI;
  throw new FormulaError(`neznámá míra „${node.name}“${didYouMean(node.name, scope.keys())}`, node);
}

/** Tolerance porovnání čísel (`0.1 + 0.2 = 0.3` i `<= 0.3` platí); v mm zanedbatelná. */
const EPSILON = 1e-9;

function arithmetic(op: string, a: number, b: number, node: FormulaNode): number {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '*':
      return a * b;
    case '/':
      if (b === 0) throw new FormulaError('dělení nulou', node);
      return a / b;
    case '^':
      return a ** b;
    case '<':
      return a < b - EPSILON ? 1 : 0;
    case '<=':
      return a <= b + EPSILON ? 1 : 0;
    case '>':
      return a > b + EPSILON ? 1 : 0;
    default:
      return a >= b - EPSILON ? 1 : 0;
  }
}

function binary(node: FormulaNode & { kind: 'bin' }, scope: FormulaScope): FormulaValue {
  const left = value(node.left, scope);
  if (node.op === 'and') return num(left, node.left) !== 0 && truth(node.right, scope) ? 1 : 0;
  if (node.op === 'or') return num(left, node.left) !== 0 || truth(node.right, scope) ? 1 : 0;
  const right = value(node.right, scope);
  if (node.op === '=' || node.op === '<>') {
    if (typeof left !== typeof right) {
      throw new FormulaError('nelze porovnat číslo s textem', node);
    }
    const same = typeof left === 'number' ? Math.abs(left - (right as number)) <= EPSILON : left === right;
    return same === (node.op === '=') ? 1 : 0;
  }
  return finite(arithmetic(node.op, num(left, node.left), num(right, node.right), node), node);
}

function truth(node: FormulaNode, scope: FormulaScope): boolean {
  return num(value(node, scope), node) !== 0;
}

function call(node: FormulaNode & { kind: 'call' }, scope: FormulaScope): FormulaValue {
  if (node.fn === 'if') {
    const [cond, yes, no] = node.args as [FormulaNode, FormulaNode, FormulaNode];
    return truth(cond, scope) ? value(yes, scope) : value(no, scope);
  }
  const args = node.args.map((a) => num(value(a, scope), a));
  const fn = Object.hasOwn(FUNCTIONS, node.fn) ? FUNCTIONS[node.fn] : undefined;
  if (!fn) throw new FormulaError(`neznámá funkce „${node.fn}“`, node);
  try {
    return finite(fn(...args), node);
  } catch (e) {
    if (e instanceof MathProblem) throw new FormulaError(e.message, node);
    throw e;
  }
}

function value(node: FormulaNode, scope: FormulaScope): FormulaValue {
  switch (node.kind) {
    case 'num':
    case 'str':
      return node.value;
    case 'name':
      return lookup(node, scope);
    case 'neg':
      return -num(value(node.arg, scope), node.arg);
    case 'not':
      return truth(node.arg, scope) ? 0 : 1;
    case 'bin':
      return binary(node, scope);
    case 'call':
      return call(node, scope);
  }
}

/** Hodnota stromu, nebo chyba (nikdy nevyhodí). */
export function evaluateNode(node: FormulaNode, scope: FormulaScope): FormulaValue | FormulaError {
  try {
    return value(node, scope);
  } catch (e) {
    if (e instanceof FormulaError) return e;
    throw e;
  }
}

/** Rozloží a spočítá vzorec; vrátí hodnotu, nebo chybu s místem. */
export function evaluateFormula(
  text: string | number,
  scope: FormulaScope = new Map(),
): FormulaValue | FormulaError {
  const node = parseFormula(text);
  return node instanceof FormulaError ? node : evaluateNode(node, scope);
}

/** Jako `evaluateFormula`, ale výsledek musí být číslo (rozměr, poloha, vztah). */
export function evaluateNumber(text: string | number, scope?: FormulaScope): number | FormulaError {
  const v = evaluateFormula(text, scope);
  if (typeof v !== 'string') return v;
  const len = String(text).length;
  return new FormulaError(`vzorec dává text „${v}“, čekám číslo`, { start: 0, end: len });
}

/** Jména měr a vztahů, na která vzorec odkazuje (s místem), bez `pi`. */
export function namesIn(node: FormulaNode): (Span & { name: string })[] {
  switch (node.kind) {
    case 'name':
      return node.name.toLowerCase() === 'pi' ? [] : [node];
    case 'neg':
    case 'not':
      return namesIn(node.arg);
    case 'bin':
      return [...namesIn(node.left), ...namesIn(node.right)];
    case 'call':
      return node.args.flatMap(namesIn);
    default:
      return [];
  }
}
