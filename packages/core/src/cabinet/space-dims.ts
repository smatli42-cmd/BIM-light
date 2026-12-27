// Dočasné kóty vybrané přihrádky (průchod nábytkem 2026-12-27): světlá šířka a výška, číslo jde přepsat jako u okna
// v Revitu. Každá míra patří dílu nejbližšího dělení v tom směru; nedělený směr je jen údaj (mění ho rozměr skříně).
import type { GridPath } from '../panel-grid/types.ts';
import { nodeAt } from '../panel-grid/edit.ts';
import { laidSpaces, spaceKey, spacesOf } from './spaces.ts';
import type { Cabinet } from './types.ts';

export interface SpaceDim {
  /** 'h' = šířka, 'v' = výška. */
  readonly dir: 'h' | 'v';
  readonly a: number;
  readonly b: number;
  /** Střed přihrádky v druhém směru (kudy kóta vede). */
  readonly mid: number;
  readonly value: number;
  /** Díl dělení, jehož světlost číslo mění (cabinet.setSpaceSize); null = jen údaj. */
  readonly path: GridPath | null;
}

/** Nejbližší díl dělení ve směru `dir` nad přihrádkou. */
function sizedBy(c: Cabinet, path: GridPath, dir: 'cols' | 'rows'): GridPath | null {
  for (let n = path.length; n > 0; n--) {
    const up = nodeAt(spacesOf(c), path.slice(0, n - 1));
    if (up.kind === 'split' && up.dir === dir) return path.slice(0, n);
  }
  return null;
}

/** Světlá šířka a výška přihrádky v mm vlastní soustavy čela (x zleva, z od spodku). */
export function spaceDims(c: Cabinet, path: GridPath): SpaceDim[] {
  const r = laidSpaces(c).spaces.find((x) => spaceKey(x.path) === spaceKey(path))?.rect;
  if (!r) return [];
  const [w, h] = [r.x1 - r.x0, r.z1 - r.z0];
  return [
    {
      ...{ dir: 'h', a: r.x0, b: r.x1, mid: (r.z0 + r.z1) / 2 },
      ...{ value: Math.round(w), path: sizedBy(c, path, 'cols') },
    },
    {
      ...{ dir: 'v', a: r.z0, b: r.z1, mid: (r.x0 + r.x1) / 2 },
      ...{ value: Math.round(h), path: sizedBy(c, path, 'rows') },
    },
  ];
}
