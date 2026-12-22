// Vysvětlení nesplněné kontroly mezerou (PS6, maketa A4): kontrola tvaru „a + 100 <= b“ se přečte jako mezera
// mezi dvěma hranami dílů – kolik zbývá, kolik má být a mezi čím. Kresba podle toho nakreslí červenou kótu.
// Jiný tvar kontroly (podmínky, násobky) mezeru nemá a ukáže se jen zpráva šablony.
import type { CheckDef } from '../relations.ts';
import { FormulaError, type FormulaNode, type FormulaValue } from '../formula/ast.ts';
import { evaluateNode } from '../formula/evaluate.ts';
import { parseFormula } from '../formula/parser.ts';
import type { PartSolid } from '../parts.ts';
import { SIZE_OF, type Axis } from './size-expr.ts';

export interface CheckGap {
  readonly axis: Axis;
  /** Hrany v mm kusu: konec prvního dílu a začátek druhého. */
  readonly from: number;
  readonly to: number;
  readonly actual: number;
  readonly required: number;
  /** Díly, mezi kterými mezera je. */
  readonly low: PartSolid;
  readonly high: PartSolid;
}

/** Součet jako členy se znaménkem. */
function terms(n: FormulaNode, sign: 1 | -1 = 1): { node: FormulaNode; sign: 1 | -1 }[] {
  if (n.kind === 'bin' && n.op === '+') return [...terms(n.left, sign), ...terms(n.right, sign)];
  if (n.kind === 'bin' && n.op === '-')
    return [...terms(n.left, sign), ...terms(n.right, sign === 1 ? -1 : 1)];
  return [{ node: n, sign }];
}

const isConst = (n: FormulaNode) => n.kind === 'num' || (n.kind === 'neg' && n.arg.kind === 'num');

/** Pevná vzdálenost v součtu a hodnota zbytku. */
function split(n: FormulaNode, scope: ReadonlyMap<string, FormulaValue>) {
  let fixed = 0;
  let rest = 0;
  for (const t of terms(n)) {
    const v = evaluateNode(t.node, scope);
    if (v instanceof FormulaError || typeof v !== 'number') return null;
    if (isConst(t.node)) fixed += t.sign * v;
    else rest += t.sign * v;
  }
  return { fixed, rest };
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.05;

/** Díly, jejichž hrany leží na mezích mezery (první osa, kde se najdou; svisle napřed). */
function edgesAt(solids: readonly PartSolid[], from: number, to: number) {
  for (const axis of ['z', 'x', 'y'] as const) {
    const size = SIZE_OF[axis];
    const low = solids.find((s) => !s.cut && near(s[axis] + s[size], from));
    const high = solids.find((s) => !s.cut && s.part !== low?.part && near(s[axis], to));
    if (low && high) return { axis, low, high };
  }
  return null;
}

/** Mezera, kterou kontrola hlídá, pro spočtené hodnoty a tělesa; null = kontrola takový tvar nemá. */
export function checkGap(
  c: CheckDef,
  values: Readonly<Record<string, FormulaValue>>,
  solids: readonly PartSolid[],
): CheckGap | null {
  const n = parseFormula(c.formula);
  if (n instanceof FormulaError || n.kind !== 'bin') return null;
  const less = n.op === '<' || n.op === '<=';
  if (!less && n.op !== '>' && n.op !== '>=') return null;
  const scope = new Map(Object.entries(values));
  const small = split(less ? n.left : n.right, scope);
  const big = split(less ? n.right : n.left, scope);
  if (!small || !big) return null;
  const [from, to] = [small.rest, big.rest];
  const at = edgesAt(solids, from, to);
  return at && { ...at, from, to, actual: to - from, required: small.fixed - big.fixed };
}
