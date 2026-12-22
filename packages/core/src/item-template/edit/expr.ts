// Skládání vzorců z voleb nabídek (PS6 Umístit): sčítání a odčítání textů vzorců se závorkami jen tam, kde jsou
// potřeba, a bez přičítání nuly – výsledek má číst člověk („výška - deska“, ne „(výška) - (deska) - 0“).
import type { Formula } from '../custom-types.ts';
import { FormulaError, type FormulaNode } from '../formula/ast.ts';
import { evaluateNode } from '../formula/evaluate.ts';
import { parseFormula } from '../formula/parser.ts';

const nodeOf = (f: Formula): FormulaNode | null => {
  const n = parseFormula(f);
  return n instanceof FormulaError ? null : n;
};

/** Číslo, když vzorec nemá žádnou míru; jinak null. */
export function constantOf(f: Formula): number | null {
  const n = nodeOf(f);
  const v = n && evaluateNode(n, new Map());
  return typeof v === 'number' ? v : null;
}

const isZero = (f: Formula) => constantOf(f) === 0;
const isSum = (f: Formula) => {
  const n = nodeOf(f);
  return (
    !!n && ((n.kind === 'bin' && (n.op === '+' || n.op === '-')) || n.kind === 'neg' || n.kind === 'not')
  );
};
const isLoose = (f: Formula) => {
  const n = nodeOf(f);
  return !!n && n.kind === 'bin' && !['+', '-', '*', '/', '^'].includes(n.op);
};
/** Závorky jen kolem toho, co váže volněji než okolí. */
const wrap = (f: Formula, when: (f: Formula) => boolean) => {
  const s = String(f).trim();
  const covered = nodeOf(f)?.start === 0 && s.startsWith('(') && nodeOf(s.slice(1, -1)) !== null;
  return when(f) && !covered ? `(${s})` : s;
};

export function plus(a: Formula, b: Formula): string {
  const [x, y] = [constantOf(a), constantOf(b)];
  if (x !== null && y !== null) return num(x + y);
  if (isZero(a)) return String(b).trim();
  if (isZero(b)) return String(a).trim();
  return `${wrap(a, isLoose)} + ${wrap(b, isLoose)}`;
}

export function minus(a: Formula, b: Formula): string {
  const [x, y] = [constantOf(a), constantOf(b)];
  if (x !== null && y !== null) return num(x - y);
  if (isZero(b)) return String(a).trim();
  return `${wrap(a, isLoose)} - ${wrap(b, (f) => isSum(f) || isLoose(f))}`;
}

export const half = (a: Formula): string => {
  const v = constantOf(a);
  return v !== null ? num(v / 2) : `${wrap(a, (f) => isSum(f) || isLoose(f))} / 2`;
};

export const twice = (a: Formula): string => {
  const v = constantOf(a);
  return v !== null ? num(v * 2) : `2*${wrap(a, (f) => isSum(f) || isLoose(f))}`;
};

export const num = (v: number): string => String(Math.round(v * 1000) / 1000);

/** Zápis stromu bez mezer a zbytečných závorek – pro porovnání dvou vzorců. */
function canon(n: FormulaNode): string {
  if (n.kind === 'num') return num(n.value);
  if (n.kind === 'str') return JSON.stringify(n.value);
  if (n.kind === 'name') return n.name;
  if (n.kind === 'neg' || n.kind === 'not') return `${n.kind}(${canon(n.arg)})`;
  if (n.kind === 'call') return `${n.fn}(${n.args.map(canon).join(',')})`;
  return `(${canon(n.left)}${n.op}${canon(n.right)})`;
}

/** Jsou vzorce stejné až na mezery a závorky? */
export function sameFormula(a: Formula | undefined, b: Formula | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  const [x, y] = [nodeOf(a), nodeOf(b)];
  return !!x && !!y && canon(x) === canon(y);
}
