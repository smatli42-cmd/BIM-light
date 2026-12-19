// Dočasné kóty společného dílu (připomínka uživatele k A5d: „nejde dát kóta ke společné části, kdybych ji
// chtěl přesně napozicovat“). Jako dočasné kóty v Revitu: od každého konce dílu k nejbližší hraně kusu nebo
// líci stěny a u soklu zapuštění od líce korpusu; číslo kóty jde přepsat a díl se posune tak, aby kóta
// měla zadanou hodnotu (Rozhodl Code A5d-9). Výsledek je jeden příkaz assembly.updateSharedPart.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { dragSharedEnd, sharedEdges, sharedEndGrips, type SharedEnd } from './shared-ends.ts';
import { dragPlinthSetback, plinthSetbackGrip } from './shared-setback.ts';

export type SharedDimKey = SharedEnd | 'setback';

export interface SharedTempDim {
  readonly key: SharedDimKey;
  /** Směr kóty: 'x' po ose sestavy, 'y' dozadu (soustava sestavy). */
  readonly dir: 'x' | 'y';
  /** Odkaz (hrana kusu, líc stěny, líc korpusu) a měřený bod dílu. */
  readonly from: number;
  readonly to: number;
  readonly value: number;
  readonly ref: string;
}

/** Kóta se nekreslí k hraně, na které konec leží (0 mm) – měří se k nejbližší další. */
const SAME = 0.5;

function endDim(m: Model, id: Id, end: SharedEnd, x: number): SharedTempDim | null {
  let best: { x: number; label: string } | null = null;
  for (const e of sharedEdges(m, id))
    if (Math.abs(e.x - x) > SAME && (!best || Math.abs(e.x - x) < Math.abs(best.x - x))) best = e;
  return (
    best && {
      key: end,
      dir: 'x',
      from: best.x,
      to: x,
      value: Math.round(Math.abs(x - best.x)),
      ref: best.label,
    }
  );
}

/** Dočasné kóty vybraného dílu: konce k nejbližším hranám, u soklu zapuštění. */
export function sharedTempDims(m: Model, id: Id): SharedTempDim[] {
  const out = sharedEndGrips(m, id).flatMap((g) => endDim(m, id, g.end, g.x) ?? []);
  const sb = plinthSetbackGrip(m, id);
  const d = sb && dragPlinthSetback(m, id, sb.y, { tol: 0, free: true });
  if (sb && d)
    out.push({
      key: 'setback',
      dir: 'y',
      from: sb.y - d.overhang,
      to: sb.y,
      value: d.overhang,
      ref: 'líc korpusu',
    });
  return out;
}

export interface SharedDimSet {
  readonly params: Readonly<Record<string, unknown>> & { readonly id: Id };
  readonly error: string | null;
}

/** Přepsaná kóta: díl posune tak, aby kóta měla hodnotu `value` (odkaz zůstane na své straně). */
export function setSharedTempDim(m: Model, id: Id, key: SharedDimKey, value: number): SharedDimSet | null {
  const dim = sharedTempDims(m, id).find((d) => d.key === key);
  if (!dim) return null;
  if (key === 'setback') {
    const r = dragPlinthSetback(m, id, 0, { tol: 0, exact: value });
    return r && { params: r.params, error: r.error };
  }
  const side = Math.sign(dim.to - dim.from) || 1;
  const r = dragSharedEnd(m, id, key, dim.from + side * value, { tol: 0, free: true });
  return r && { params: r.params, error: r.error };
}
