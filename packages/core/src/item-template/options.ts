// Text ve vzorci jen jako volba míry (navrh-p2b-sablony 5.1: `typ = "kulatý"`). Překlep ve volbě by jinak
// tiše dal „ne“ – proto se hlásí s návrhem jako neznámá míra.
import { FormulaError, issueOf, type FormulaIssue, type FormulaNode } from './formula/ast.ts';
import { didYouMean } from './formula/names.ts';
import type { ParamDef } from './measures.ts';

function children(node: FormulaNode): readonly FormulaNode[] {
  if (node.kind === 'bin') return [node.left, node.right];
  if (node.kind === 'neg' || node.kind === 'not') return [node.arg];
  if (node.kind === 'call') return node.args;
  return [];
}

function compared(node: FormulaNode, params: readonly ParamDef[]): FormulaError | undefined {
  if (node.kind !== 'bin' || (node.op !== '=' && node.op !== '<>')) return undefined;
  const pair = [node.left, node.right];
  const name = pair.find((n) => n.kind === 'name');
  const text = pair.find((n) => n.kind === 'str');
  if (name?.kind !== 'name' || text?.kind !== 'str') return undefined;
  const options = params.find((p) => p.key === name.name)?.options;
  if (!options) return new FormulaError(`míra „${name.name}“ nemá volby, nelze ji porovnat s textem`, node);
  if (options.includes(text.value)) return undefined;
  const hint = didYouMean(text.value, options);
  return new FormulaError(
    `míra „${name.name}“ nemá volbu „${text.value}“${hint} (volby: ${options.join(', ')})`,
    text,
  );
}

/** Chyby porovnání míry s textem, který není mezi jejími volbami. */
export function optionIssues(path: string, node: FormulaNode, params: readonly ParamDef[]): FormulaIssue[] {
  const own = compared(node, params);
  const below = children(node).flatMap((c) => optionIssues(path, c, params));
  return own ? [issueOf(path, own), ...below] : below;
}
