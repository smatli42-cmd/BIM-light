// Dočasné kóty společného dílu (připomínka uživatele k A5d: „nejde dát kóta ke společné části, kdybych ji
// chtěl přesně napozicovat“). Jako dočasné kóty v Revitu: od každého konce dílu k vnějšímu okraji sestavy
// (připomínka 3) a u soklu zapuštění od líce korpusu; číslo kóty jde přepsat a díl se posune tak, aby kóta
// měla zadanou hodnotu (Rozhodl Code A5d-9). Výsledek je jeden příkaz assembly.updateSharedPart.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { dragSharedEnd, sharedEndGrips, sharedOuter, type SharedEnd } from './shared-ends.ts';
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

/** Kóta konce měří vždy od vnějšího okraje sestavy na své straně (začátek od levého, konec od pravého),
 *  i když je 0 – nepřeskakuje k bližší hraně kusu (připomínka uživatele k A5d 3, Rozhodl Code A5d-11). */
function endDim(m: Model, id: Id, end: SharedEnd, x: number): SharedTempDim | null {
  const o = sharedOuter(m, id);
  if (!o) return null;
  const ref = end === 'start' ? o.x0 : o.x1;
  return {
    key: end,
    dir: 'x',
    from: ref,
    to: x,
    value: Math.round(Math.abs(x - ref)),
    ref: end === 'start' ? 'levý okraj sestavy' : 'pravý okraj sestavy',
  };
}

/** Dočasné kóty vybraného dílu: konce od vnějších okrajů sestavy, u soklu zapuštění. */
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
  // Konec zůstane na své straně okraje; konec přímo na okraji se posune dovnitř sestavy.
  const side = Math.sign(dim.to - dim.from) || (key === 'start' ? 1 : -1);
  const r = dragSharedEnd(m, id, key, dim.from + side * value, { tol: 0, free: true });
  return r && { params: r.params, error: r.error };
}
