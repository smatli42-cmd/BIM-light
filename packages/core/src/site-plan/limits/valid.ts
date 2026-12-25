// Kontrola seznamu ochran: stejná pro příkaz i pro načtený soubor. Vrací česky první problém, null = v pořádku.
import { insideCz, OUTSIDE } from '../../terrain/cuzk/heights.ts';
import type { JtskPoint } from '../../terrain/types.ts';
import { isDay, isPoint, isRec } from '../../terrain/valid-shape.ts';
import { LIMIT_KINDS, LIMIT_STATES } from './types.ts';

const MAX_TEXT = 1000;
const isText = (v: unknown) => typeof v === 'string' && v.length <= MAX_TEXT;
const oneOf = (list: readonly string[], v: unknown) => typeof v === 'string' && list.includes(v);

function rowProblem(r: unknown): string | null {
  if (!isRec(r) || !oneOf(LIMIT_KINDS, r['kind'])) return 'neznámý druh omezení';
  if (!oneOf(LIMIT_STATES, r['state'])) return 'neznámý stav omezení';
  if (!isText(r['text']) || (r['source'] !== undefined && !isText(r['source']))) return 'údaj musí být krátký text';
  if (!isDay(r['checked'])) return 'den zjištění musí být RRRR-MM-DD';
  return oneOf(['service', 'other'], r['origin']) ? null : 'neznámý původ údaje';
} // prettier-ignore

export function limitsProblem(v: unknown): string | null {
  if (!isRec(v) || !Array.isArray(v['rows']) || !isRec(v['place'])) return 'chybný tvar seznamu';
  const { label, at } = v['place'];
  if (!isText(label) || !isPoint(at)) return 'místo musí mít název a střed';
  if (!insideCz(...(at as JtskPoint))) return OUTSIDE;
  const rows = v['rows'] as unknown[];
  const bad = rows.map(rowProblem).find((x) => x);
  if (bad) return bad;
  return new Set(rows.map((r) => (r as { kind: string }).kind)).size === rows.length ? null : 'druh je v seznamu dvakrát'; // prettier-ignore
}
