// Zapnutí nezávislých čel (atyp A2, Rozhodl Code 7): mřížka čel vznikne kopií dnešních čel přihrádek –
// stejné dělení (i jen čela), velikost dílu = viditelný rozměr čel dílu, obsah čela (dvířka, pant, druh pantu,
// zásuvky, úchytka, prosklení) z přihrádky. Rovnoměrné díly se stejnými čely zůstanou rovnoměrné.
import type { GridPath, GridRect, GridSplit } from '../panel-grid/types.ts';
import type { Thick } from './corpus.ts';
import { frontOuter, hasFront, unfit, type FrontCell, type FrontNode } from './front-grid.ts';
import { roleThickness } from './roles.ts';
import { spaceFronts, spacesOf } from './spaces.ts';
import type { Cabinet, CabinetSpace, SpaceNode } from './types.ts';

const CELL_KEYS = [
  'front',
  'hinge',
  'overlay',
  'drawers',
  'drawerHeights',
  'drawerDepth',
  'handle',
  'glazing',
  'styleId',
] as const;

/** Obsah čela přihrádky jako pole mřížky čel. */
export function cellOf(sp: CabinetSpace): FrontCell {
  const out: Record<string, unknown> = { kind: 'panel' };
  for (const k of CELL_KEYS) if (sp[k] !== undefined) out[k] = sp[k];
  return out as unknown as FrontCell;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Mřížka čel podle dnešních čel přihrádek skříně. */
export function facesFromSpaces(c: Cabinet): FrontNode {
  const spaces = spacesOf(c);
  if (!c.corpus)
    return cellOf(spaces.kind === 'panel' ? spaces : { kind: 'panel', shelves: 0, front: 'none' });
  const t: Thick = (r) => roleThickness(c.roles, r);
  const base = { p: c.corpus, t, y0: hasFront(spaces) ? t('door') : 0, D: c.corpus.depth };
  const { lay, fr } = spaceFronts(base, spaces);
  const o = frontOuter(c.corpus);
  const rects = lay.panels.map((x) => ({ path: x.path, r: unfit(fr(x), o, t('carcass')) }));
  const extent = (path: GridPath, cols: boolean) => {
    const in_ = rects.filter((x) => path.every((v, k) => x.path[k] === v)).map((x) => x.r);
    const lo = (r: GridRect) => (cols ? r.x0 : r.z0);
    const hi = (r: GridRect) => (cols ? r.x1 : r.z1);
    return Math.max(...in_.map(hi)) - Math.min(...in_.map(lo));
  };
  const copy = (n: SpaceNode, path: GridPath): FrontNode => {
    if (n.kind === 'panel') return cellOf(n);
    const sp = n as GridSplit<CabinetSpace>;
    const sizes = sp.children.map((_, i) => r1(extent([...path, i], sp.dir === 'cols')));
    const even = sizes.every((v) => Math.abs(v - (sizes[0] as number)) < 0.5);
    return {
      kind: 'split',
      dir: sp.dir,
      bar: null,
      sizes: sizes.map((v, i) => (even || i === sizes.length - 1 ? null : v)),
      children: sp.children.map((x, i) => copy(x, [...path, i])),
    };
  };
  return copy(spaces, []);
}
