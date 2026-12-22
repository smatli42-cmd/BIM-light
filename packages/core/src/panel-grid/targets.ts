// K čemu se přichytí dělení mřížky polí při tažení a rozdělení pole (standard-rucni-kresleni 2.3, etapa RK6):
// osa otvoru, stejné díly, třetiny, zákryt s jiným dělením a poloha souměrná k němu. Poloha je v mm od začátku
// osy, po které se dělí: sloupky od levého okraje otvoru, příčky od spodku.
import type { GridPath, SplitDir } from './types.ts';
import type { LaidSplit } from './layout.ts';

export interface DivideTarget {
  readonly at: number;
  readonly label: string;
}

/** Hranice dílů dělení v souřadnici osy (sloupce zleva, řady shora dolů). */
export const splitLines = (s: LaidSplit): number[] =>
  s.bounds.map((b) => (s.dir === 'cols' ? s.rect.x0 + b : s.rect.z1 - b));

export interface DivideQuery {
  readonly dir: SplitDir;
  /** Meze, mezi kterými dělení leží (krajní hrany obou sousedních dílů). */
  readonly from: number;
  readonly to: number;
  /** Celý otvor po ose dělení. */
  readonly size: number;
  /** Tažená hranice – sama sobě cílem není. */
  readonly skip?: { readonly path: GridPath; readonly index: number };
}

const same = (a: GridPath, b: GridPath) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Cíle přichycení od nejdůležitějšího; stejná poloha je jednou, s prvním názvem. */
export function divideTargets(splits: readonly LaidSplit[], q: DivideQuery): DivideTarget[] {
  const cols = q.dir === 'cols';
  const len = q.to - q.from;
  const out: DivideTarget[] = [
    { at: q.size / 2, label: cols ? 'osa otvoru' : 'střed výšky' },
    { at: q.from + len / 2, label: 'stejné díly' },
    { at: q.from + len / 3, label: 'třetina' },
    { at: q.from + (2 * len) / 3, label: 'třetina' },
  ];
  const others = splits
    .filter((s) => s.dir === q.dir)
    .flatMap((s) =>
      splitLines(s)
        .slice(1, -1)
        .filter((_, i) => !(q.skip && q.skip.index === i && same(q.skip.path, s.path))),
    );
  for (const at of others) out.push({ at, label: 'v ose dělení' });
  if (cols) for (const at of others) out.push({ at: q.size - at, label: 'souměrně' });
  const inside = out.filter((t) => t.at > q.from + 1 && t.at < q.to - 1);
  return inside.filter((t, i) => inside.findIndex((o) => Math.abs(o.at - t.at) < 0.5) === i);
}
