// Světlá šířka a výška přihrádky: která úroveň dělení ji řídí (příkaz cabinet.setSpaceSize) a kolik teď měří.
import { laidSpaces, nodeAt, spacesOf, type Cabinet, type GridPath, type SplitDir } from '@bim-light/core';

export interface Clear {
  /** Díl dělení, jehož velikost míru mění; null = celá šířka / výška skříně, mění ji rozměry skříně. */
  readonly path: GridPath | null;
  readonly size: number;
  /** Rovnoměrný díl (dělí se o zbytek s ostatními). */
  readonly even: boolean;
}

/** Míra přihrádky nebo dělení na `path` ve směru `dir` (cols = šířka, rows = výška). */
export function clearOf(c: Cabinet, path: GridPath, dir: SplitDir): Clear {
  const inside = laidSpaces(c).spaces.filter((x) => path.every((v, i) => x.path[i] === v));
  const lo = Math.min(...inside.map(({ rect: r }) => (dir === 'cols' ? r.x0 : r.z0)));
  const hi = Math.max(...inside.map(({ rect: r }) => (dir === 'cols' ? r.x1 : r.z1)));
  const size = Math.round(hi - lo);
  for (let n = path.length; n > 0; n--) {
    const up = nodeAt(spacesOf(c), path.slice(0, n - 1));
    if (up.kind === 'split' && up.dir === dir)
      return { path: path.slice(0, n), size, even: up.sizes[path[n - 1] as number] == null };
  }
  return { path: null, size, even: false };
}
