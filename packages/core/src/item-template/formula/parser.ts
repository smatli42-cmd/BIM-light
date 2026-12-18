// Rozklad vzorce na strom (navrh-p2b-sablony 5.2 bod 1). Pratt parser = metoda, kde každý operátor má
// „sílu vazby“, takže `a + b * c` se přečte jako `a + (b * c)`. Strom se ukládá do mezipaměti podle textu.
import { FormulaError, type BinaryOp, type FormulaNode } from './ast.ts';
import { ARITY } from './functions.ts';
import { tokenize, type Token } from './lexer.ts';
import { MAX_FORMULA_DEPTH } from './limits.ts';
import { AND_WORDS, didYouMean, FUNCTION_NAMES, NOT_WORDS, OR_WORDS } from './names.ts';

/** Síla vazby operátorů (vyšší váže těsněji). `^` je zprava, porovnání se neřetězí. */
const POWER: Readonly<Record<BinaryOp, number>> = {
  or: 1,
  and: 2,
  '<': 4,
  '<=': 4,
  '>': 4,
  '>=': 4,
  '=': 4,
  '<>': 4,
  '+': 5,
  '-': 5,
  '*': 6,
  '/': 6,
  '^': 8,
};
const NOT_POWER = 3;
const NEG_POWER = 7;
const COMPARE = 4;

class Parser {
  private at = 0;
  private depth = 0;
  constructor(private readonly tokens: Token[]) {}

  /** Token na řadě; za koncem zůstává poslední token `end`. */
  private peek(): Token {
    return this.tokens[Math.min(this.at, this.tokens.length - 1)] as Token;
  }
  private next(): Token {
    const t = this.peek();
    this.at++;
    return t;
  }

  private expect(op: string): Token {
    const t = this.next();
    if (t.kind !== 'op' || t.value !== op) {
      const what = t.kind === 'end' ? 'konec vzorce' : `„${t.value}“`;
      throw new FormulaError(`čekal jsem „${op}“, ale je tu ${what}`, t);
    }
    return t;
  }

  /** Infixový operátor na řadě, nebo `undefined`. Slovní spojky jen v této poloze (`a`, `nebo`). */
  private infix(): BinaryOp | undefined {
    const t = this.peek();
    if (t.kind === 'op' && t.value in POWER) return t.value as BinaryOp;
    if (t.kind !== 'name') return undefined;
    const w = t.value.toLowerCase();
    if (AND_WORDS.includes(w)) return 'and';
    if (OR_WORDS.includes(w)) return 'or';
    return undefined;
  }

  parse(rbp = 0): FormulaNode {
    if (++this.depth > MAX_FORMULA_DEPTH) {
      throw new FormulaError(`vzorec je příliš vnořený (nejvýš ${MAX_FORMULA_DEPTH} úrovní)`, this.peek());
    }
    let left = this.prefix();
    let compared = false; // porovnání v této smyčce (závorka sem nepatří, ta je z prefix)
    for (let op = this.infix(); op && POWER[op] > rbp; op = this.infix()) {
      const t = this.next();
      const right = this.parse(op === '^' ? POWER[op] - 1 : POWER[op]);
      if (POWER[op] === COMPARE && compared) {
        throw new FormulaError('porovnání nelze řetězit – použijte „a“ (and)', t);
      }
      compared = POWER[op] === COMPARE;
      left = { kind: 'bin', op, left, right, start: left.start, end: right.end };
    }
    this.depth--;
    return left;
  }

  private prefix(): FormulaNode {
    const t = this.next();
    if (t.kind === 'num') return { kind: 'num', value: t.value, start: t.start, end: t.end };
    if (t.kind === 'str') return { kind: 'str', value: t.value, start: t.start, end: t.end };
    if (t.kind === 'name') return this.word(t);
    if (t.kind === 'op' && t.value === '-') return this.unary('neg', t, NEG_POWER);
    if (t.kind === 'op' && t.value === '+') return this.parse(NEG_POWER);
    if (t.kind === 'op' && t.value === '(') {
      const inner = this.parse();
      const close = this.expect(')');
      return { ...inner, start: t.start, end: close.end };
    }
    const what = t.kind === 'end' ? 'vzorec končí příliš brzy' : `nečekané „${t.value}“`;
    throw new FormulaError(what, t);
  }

  private unary(kind: 'neg' | 'not', t: Token, power: number): FormulaNode {
    const arg = this.parse(power);
    return { kind, arg, start: t.start, end: arg.end };
  }

  private word(t: Token & { kind: 'name' }): FormulaNode {
    const lower = t.value.toLowerCase();
    if (NOT_WORDS.includes(lower)) return this.unary('not', t, NOT_POWER);
    const after = this.peek();
    if (after.kind === 'op' && after.value === '(') return this.call(t, lower);
    return { kind: 'name', name: t.value, start: t.start, end: t.end };
  }

  private call(t: Token, fn: string): FormulaNode {
    const arity = Object.hasOwn(ARITY, fn) ? ARITY[fn] : undefined;
    if (!arity) {
      throw new FormulaError(`neznámá funkce „${t.value}“${didYouMean(fn, FUNCTION_NAMES)}`, t);
    }
    this.expect('(');
    const args: FormulaNode[] = [];
    if (!(this.peek().kind === 'op' && this.peek().value === ')')) {
      do args.push(this.parse());
      while (this.peek().kind === 'op' && this.peek().value === ',' && this.next());
    }
    const close = this.expect(')');
    if (args.length < arity.min || args.length > arity.max) {
      const want = arity.min === arity.max ? `${arity.min}` : `aspoň ${arity.min}`;
      throw new FormulaError(`funkce ${fn} chce ${want} argumentů, dostala ${args.length}`, t);
    }
    return { kind: 'call', fn, args, start: t.start, end: close.end };
  }

  finish(node: FormulaNode): FormulaNode {
    const t = this.peek();
    if (t.kind !== 'end') throw new FormulaError(`nečekané „${t.value}“ za koncem výrazu`, t);
    if (treeDepth(node) > MAX_FORMULA_DEPTH) {
      throw new FormulaError(`vzorec je příliš vnořený (nejvýš ${MAX_FORMULA_DEPTH} úrovní)`, node);
    }
    return node;
  }
}

/** Hloubka stromu (návrh 5.2 bod 4); řetěz `1+1+…` je hluboký i bez závorek. */
function treeDepth(node: FormulaNode): number {
  if (node.kind === 'bin') return 1 + Math.max(treeDepth(node.left), treeDepth(node.right));
  if (node.kind === 'neg' || node.kind === 'not') return 1 + treeDepth(node.arg);
  if (node.kind === 'call') return 1 + Math.max(0, ...node.args.map(treeDepth));
  return 1;
}

const CACHE_SIZE = 2000;
const cache = new Map<string, FormulaNode | FormulaError>();

/** Strom vzorce, nebo chyba (nikdy nevyhodí). Číslo se bere jako vzorec s tímto číslem. */
export function parseFormula(text: string | number): FormulaNode | FormulaError {
  const source = typeof text === 'number' ? String(text) : text;
  const hit = cache.get(source);
  if (hit) return hit;
  let result: FormulaNode | FormulaError;
  try {
    const p = new Parser(tokenize(source));
    result = p.finish(p.parse());
  } catch (e) {
    if (!(e instanceof FormulaError)) throw e;
    result = e;
  }
  if (cache.size >= CACHE_SIZE) cache.clear();
  cache.set(source, result);
  return result;
}
