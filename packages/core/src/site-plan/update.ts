// Nové parcely proti uloženým (navrh-situace 6.3): sloučení zachová id a označení, takže posunutá čísla zůstanou na svém
// místě; porovnání řekne slovy, co se v katastru změnilo.
import type { IdGenerator } from '../ids/index.ts';
import { touches } from '../terrain/cuzk/replies.ts';
import type { JtskBox, JtskPoint, Parcel } from '../terrain/types.ts';
import { innerPoint, insideRings } from './geometry.ts';

type Fresh = Omit<Parcel, 'id'> & { readonly id?: string };
const keyOf = (p: Pick<Parcel, 'cadastre' | 'number'>) => `${p.cadastre}/${p.number}`;

/** Dvojice stará × nová podle území a čísla (parcela z víc částí po řadě). */
function pairs(old: readonly Parcel[], fresh: readonly Fresh[]) {
  const left = new Map<string, Parcel[]>();
  for (const p of old) left.set(keyOf(p), [...(left.get(keyOf(p)) ?? []), p]);
  const list = fresh.map((f) => ({ fresh: f, old: left.get(keyOf(f))?.shift() }));
  return { list, gone: [...left.values()].flat() };
}

/**
 * Uložené parcely po stažení výřezu `box`: co je mimo něj, zůstane; co v něm už není, zmizí. Bez `box` nahradí
 * nové parcely všechny.
 */
export function mergeParcels(
  old: readonly Parcel[],
  fresh: readonly Fresh[],
  newId: IdGenerator,
  box?: JtskBox,
): Parcel[] {
  const { list, gone } = pairs(old, fresh);
  const kept = box ? gone.filter((p) => !touches(p, box)) : [];
  return [
    ...list.map(({ fresh: f, old: o }) => {
      const role = f.role ?? o?.role;
      return { ...f, id: o?.id ?? newId(), ...(role && { role }) };
    }),
    ...kept,
  ];
}

const sameRings = (a: Parcel['rings'], b: Parcel['rings']) => {
  // Služba smí obrys začít v jiném bodě: porovnává se množina bodů.
  const flat = (r: Parcel['rings']) => r.flat().map((p) => p.join(' ')).sort().join('|'); // prettier-ignore
  return flat(a) === flat(b);
};

const vecs = (rings: Parcel['rings']) => rings.map((r) => r.map(([x, y]: JtskPoint) => ({ x, y })));

export interface ParcelChanges {
  readonly count: number;
  /** „2281/1 rozdělená, nová 2281/99“; beze změny prázdné. */
  readonly text: string;
}

/** Co se od stažení v katastru změnilo ve výřezu `box`. */
export function compareParcels(all: readonly Parcel[], fresh: readonly Fresh[], box: JtskBox): ParcelChanges {
  const { list, gone } = pairs(
    all.filter((p) => touches(p, box)),
    fresh.filter((p) => touches(p, box)),
  );
  const added = list.filter((x) => !x.old).map((x) => x.fresh);
  const changed = list.flatMap((x) => (x.old && !sameRings(x.old.rings, x.fresh.rings) ? [x.old] : []));
  const middle = added.map((f) => innerPoint(vecs(f.rings)));
  const split = (p: Parcel) => middle.some((c) => c && insideRings(c, vecs(p.rings)));
  const words = [
    ...changed.map((p) => `${p.number} ${split(p) ? 'rozdělená' : 'má jinou hranici'}`),
    ...added.map((p) => `nová ${p.number}`),
    ...gone.map((p) => `${p.number} zanikla`),
  ];
  const more = words.length > 6 ? ` a další (${words.length - 6})` : '';
  return { count: words.length, text: words.slice(0, 6).join(', ') + more };
}
