// Čela přihrádek skříně (navrh-editor-skrine 2.3): obrys čela podle polohy přihrádky (na kraji přes korpus,
// uvnitř k ose dělení) a dílce čela – dvířka, pár dvířek, výplň.
import type { LaidBar } from '../panel-grid/layout.ts';
import type { GridRect } from '../panel-grid/types.ts';
import { DOOR_GAP, type Ctx, type Thick } from './corpus.ts';
import { drawerFronts } from './drawers.ts';
import type { Gen } from './spaces.ts';
import type { CabinetSpace, CorpusParams } from './types.ts';

const EPS = 0.5;

/** Světlost korpusu v rovině čela: x po šířce, z od spodku skříně. */
export function innerRect(p: CorpusParams, t: Thick): GridRect {
  const s = t('carcass');
  return { x0: s, x1: p.width - s, z0: p.plinth + s, z1: p.height - s };
}

export const key = (path: readonly number[]) => path.join('.') || 'r';

/** Obrys čela přihrádky: na kraji korpusu přes boky / dno / strop, uvnitř k ose dělení minus půl spáry. */
export function frontRect(ctx: Ctx, r: GridRect, all: readonly LaidBar[]): GridRect {
  const { p, t } = ctx;
  const inner = innerRect(p, t);
  const g = DOOR_GAP / 2;
  const across = (lo: number, hi: number, a: number, b: number) => lo < b - EPS && hi > a + EPS;
  const axis = (dir: 'cols' | 'rows', at: number, side: 1 | -1) => {
    const bar = all.find((b) =>
      dir === 'cols'
        ? Math.abs((side < 0 ? b.rect.x1 : b.rect.x0) - at) < EPS && across(r.z0, r.z1, b.rect.z0, b.rect.z1)
        : Math.abs((side < 0 ? b.rect.z1 : b.rect.z0) - at) < EPS && across(r.x0, r.x1, b.rect.x0, b.rect.x1),
    );
    if (!bar) return at - side * g;
    const mid = dir === 'cols' ? (bar.rect.x0 + bar.rect.x1) / 2 : (bar.rect.z0 + bar.rect.z1) / 2;
    return mid - side * g;
  };
  return {
    x0: r.x0 <= inner.x0 + EPS ? 0 : axis('cols', r.x0, -1),
    x1: r.x1 >= inner.x1 - EPS ? p.width : axis('cols', r.x1, 1),
    z0: r.z0 <= inner.z0 + EPS ? p.plinth : axis('rows', r.z0, -1),
    z1: r.z1 >= inner.z1 - EPS ? p.height : axis('rows', r.z1, 1),
  };
}

export function fronts(ctx: Ctx, path: readonly number[], sp: CabinetSpace, fr: GridRect): Gen[] {
  const { t } = ctx;
  const base = { orientation: 'front' as const, y: 0, z: fr.z0, width: fr.z1 - fr.z0 };
  const gen = (i: number) => `front:${key(path)}:${i}`;
  const w = fr.x1 - fr.x0;
  if (sp.front === 'drawers') return drawerFronts(ctx, gen, sp, fr);
  if (sp.front === 'filler')
    return [
      { ...base, role: 'filler', name: 'výplň', gen: gen(0), x: fr.x0, length: w, thickness: t('filler') },
    ];
  const leaf = (name: string, i: number, x: number, len: number, hinge: 'left' | 'right'): Gen => ({
    ...base,
    role: 'door',
    name,
    gen: gen(i),
    x,
    length: len,
    thickness: t('door'),
    hinge,
  });
  if (sp.front === 'door') return [leaf('dvířka', 0, fr.x0, w, sp.hinge ?? 'left')];
  if (sp.front !== 'doors') return [];
  const half = (w - DOOR_GAP) / 2;
  return [
    leaf('dvířka levá', 0, fr.x0, half, 'left'),
    leaf('dvířka pravá', 1, fr.x0 + half + DOOR_GAP, half, 'right'),
  ];
}
