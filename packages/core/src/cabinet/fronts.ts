// Čela přihrádek skříně (navrh-editor-skrine 2.3): obrys čela podle polohy přihrádky (na kraji přes korpus,
// uvnitř k ose dělení) a druhu pantu (naložený, polonaložený, vložený) a dílce čela – dvířka, výplň, zásuvky.
import type { LaidPanel } from '../panel-grid/layout.ts';
import type { OwnBar } from './bars.ts';
import type { GridRect } from '../panel-grid/types.ts';
import { DOOR_GAP, type Ctx, type Thick } from './corpus.ts';
import { drawerFronts } from './drawers.ts';
import type { Gen } from './spaces.ts';
import type { Board, CabinetSpace, CorpusParams, DoorOverlay, SpaceNode } from './types.ts';

const EPS = 0.5;

/** Světlost korpusu v rovině čela: x po šířce, z od spodku skříně. */
export function innerRect(p: CorpusParams, t: Thick): GridRect {
  const s = t('carcass');
  return { x0: s, x1: p.width - s, z0: p.plinth + s, z1: p.height - s };
}

export const key = (path: readonly number[]) => path.join('.') || 'r';

/** Druh pantu čela přihrádky (chybí = naložený). */
export const overlayOf = (sp: CabinetSpace): DoorOverlay => sp.overlay ?? 'full';

type Panels = readonly LaidPanel<CabinetSpace>[];
const across = (lo: number, hi: number, a: number, b: number) => lo < b - EPS && hi > a + EPS;

/** Hrana čela na kraji korpusu: naložený přes celý bok, polonaložený přes půl, vložený mezi boky se spárou. */
function outer(edge: number, s: number, dir: 1 | -1, mode: DoorOverlay): number {
  if (mode === 'full') return edge;
  return edge + dir * (mode === 'half' ? s / 2 : s + DOOR_GAP);
}

/**
 * Hrana čela u vnitřního dělení (připomínka uživatele 2026-12-11 / 2): polonaložený k ose příčky (sousední
 * čelo si vezme druhou půlku), naložený přes celou příčku – sdílí-li ji ale se sousedním čelem, k ose;
 * vložený k líci příčky se spárou. Dělení jen čela (bez desky): k ose dělení, vždy půl spáry.
 */
function inner(
  r: GridRect,
  dir: 'cols' | 'rows',
  at: number,
  side: 1 | -1,
  mode: DoorOverlay,
  bars: readonly OwnBar[],
  panels: Panels,
): number {
  const g = DOOR_GAP / 2;
  const touch = (x: GridRect) =>
    dir === 'cols' ? across(r.z0, r.z1, x.z0, x.z1) : across(r.x0, r.x1, x.x0, x.x1);
  const lo = (x: GridRect) => (dir === 'cols' ? x.x0 : x.z0);
  const hi = (x: GridRect) => (dir === 'cols' ? x.x1 : x.z1);
  const bar = bars.find((b) => Math.abs((side < 0 ? hi(b.rect) : lo(b.rect)) - at) < EPS && touch(b.rect));
  if (!bar) return at - side * g;
  const far = side < 0 ? lo(bar.rect) : hi(bar.rect);
  const mid = (lo(bar.rect) + hi(bar.rect)) / 2;
  if (mode === 'inset') return at - side * DOOR_GAP;
  if (mode === 'half') return mid - side * g;
  // Zdvojená deska: naložené čelo končí na polovině zdvojení (na vnější hraně své desky) s půl spárou.
  if (bar.twin) return far - side * g;
  const shared = panels.some(
    (x) =>
      x.panel.front !== 'none' && Math.abs((side < 0 ? hi(x.rect) : lo(x.rect)) - far) < EPS && touch(x.rect),
  );
  return shared ? mid - side * g : far;
}

/** Obrys čela přihrádky podle polohy v korpusu a druhu pantu. */
export function frontRect(
  ctx: Ctx,
  sp: CabinetSpace,
  r: GridRect,
  bars: readonly OwnBar[],
  panels: Panels,
): GridRect {
  const { p, t } = ctx;
  const box = innerRect(p, t);
  const s = t('carcass');
  const mode = overlayOf(sp);
  const side = (dir: 'cols' | 'rows', at: number, sd: 1 | -1) => inner(r, dir, at, sd, mode, bars, panels);
  return {
    x0: r.x0 <= box.x0 + EPS ? outer(0, s, 1, mode) : side('cols', r.x0, -1),
    x1: r.x1 >= box.x1 - EPS ? outer(p.width, s, -1, mode) : side('cols', r.x1, 1),
    z0: r.z0 <= box.z0 + EPS ? outer(p.plinth, s, 1, mode) : side('rows', r.z0, -1),
    z1: r.z1 >= box.z1 - EPS ? outer(p.height, s, -1, mode) : side('rows', r.z1, 1),
  };
}

/** Líc čela od čela skříně (y): naložené před korpusem, vložené v otvoru korpusu. */
export const frontY = (ctx: Ctx, sp: CabinetSpace, thick: number) =>
  overlayOf(sp) === 'inset' ? ctx.y0 : Math.max(0, ctx.y0 - thick);

export function fronts(ctx: Ctx, path: readonly number[], sp: CabinetSpace, fr: GridRect): Gen[] {
  const { t } = ctx;
  const overlay = overlayOf(sp);
  const base = { orientation: 'front' as const, z: fr.z0, width: fr.z1 - fr.z0, overlay };
  const gen = (i: number) => `front:${key(path)}:${i}`;
  const w = fr.x1 - fr.x0;
  if (sp.front === 'drawers') return drawerFronts(ctx, gen, sp, fr);
  if (sp.front === 'filler')
    return [
      {
        ...base,
        ...{ role: 'filler', name: 'výplň', gen: gen(0), x: fr.x0, y: frontY(ctx, sp, t('filler')) },
        ...{ length: w, thickness: t('filler') },
      },
    ];
  const leaf = (name: string, i: number, x: number, len: number, hinge?: 'left' | 'right'): Gen => ({
    ...base,
    role: 'door',
    name,
    gen: gen(i),
    x,
    y: frontY(ctx, sp, t('door')),
    length: len,
    thickness: t('door'),
    ...(hinge && { hinge }),
  });
  if (sp.front === 'door') return [leaf('dvířka', 0, fr.x0, w, sp.hinge ?? 'left')];
  // Integrované čelo spotřebiče (S2): dvířka nábytku na spotřebiči, bez pantů skříně; strana závěsu jen
  // u lednice (hinge), jinak sklopné (myčka).
  if (sp.front === 'integrated') return [leaf('čelo spotřebiče', 0, fr.x0, w, sp.hinge)];
  if (sp.front !== 'doors') return [];
  const half = (w - DOOR_GAP) / 2;
  return [
    leaf('dvířka levá', 0, fr.x0, half, 'left'),
    leaf('dvířka pravá', 1, fr.x0 + half + DOOR_GAP, half, 'right'),
  ];
}

/** Přihrádka, ze které je vygenerované čelo (klíč `front:<přihrádka>:i`); jiný dílec = null. */
export function frontSpacePath(b: { readonly gen?: string }): number[] | null {
  const m = /^front:([^:]+):\d+$/.exec(b.gen ?? '');
  if (!m) return null;
  return m[1] === 'r' ? [] : (m[1] as string).split('.').map(Number);
}

/**
 * Sklopné čelo spotřebiče (S2): integrované čelo přihrádky bez strany závěsu (myčka) – v půdorysu bez oblouku,
 * v pohledu značka vrcholem nahoru. Dvířka bez závěsu jinde se kreslí jako dřív (závěs vlevo).
 */
export function tiltFront(spaces: SpaceNode | undefined, b: Board): boolean {
  if (b.role !== 'door' || b.hinge || !spaces) return false;
  const path = frontSpacePath(b);
  let n: SpaceNode | undefined = spaces;
  for (const i of path ?? [-1]) n = n?.kind === 'split' ? n.children[i] : undefined;
  return n?.kind === 'panel' && n.front === 'integrated';
}
