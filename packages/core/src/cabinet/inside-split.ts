// Dělení přihrádky deskou v daném místě (menu nábytku, Vnitřek): příčka nebo pevná police na poloze, ne jen
// v polovině. Nové dělení se vnoří do přihrádky, takže cesty sousedů, jejich spotřebiče a smazané dílce zůstanou.
import type { GridPath, GridRect, GridSplit, SplitDir } from '../panel-grid/types.ts';
import { replaceAt } from '../panel-grid/edit.ts';
import { handShelves, placedByPart, putShelves } from './inside-shelves.ts';
import { BELOW_TOP, type SpaceRail } from './rails.ts';
import { removedAfterSplit } from './removed.ts';
import { roleThickness } from './roles.ts';
import { copies } from './space-copies.ts';
import { laidSpaces, MIN_SPACE, rebuildCabinet, spacesOf, spacesProblem } from './spaces.ts';
import type { Cabinet, CabinetSpace, SpaceNode } from './types.ts';

/** Přihrádka s polohou. */
export interface LaidSpace {
  readonly path: GridPath;
  readonly rect: GridRect;
  readonly panel: CabinetSpace;
}

export const barThickness = (c: Cabinet) => roleThickness(c.roles, 'carcass');

export const spaceAtPoint = (c: Cabinet, x: number, z: number): LaidSpace | null =>
  laidSpaces(c).spaces.find(({ rect: r }) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) ?? null;

/** Skříň s novými přihrádkami; text = proč se nevejdou. */
export function withTree(c: Cabinet, spaces: SpaceNode, removed = c.removed): Cabinet | string {
  if (!c.corpus) return 'Skříň nemá korpus – přihrádky jdou jen ve skříni z pomůcky korpus';
  const why = spacesProblem(c.corpus, spaces, c.roles);
  return why ?? rebuildCabinet(removed ? { ...c, removed } : c, c.corpus, spaces);
}

/** Poloha desky v rozsahu lo–hi (spodní / levá hrana), aby na obou stranách zbyla přihrádka; null = nevejde se. */
export function edgeInside(lo: number, hi: number, center: number, t: number): number | null {
  if (hi - lo < 2 * MIN_SPACE + t) return null;
  // Světlost před deskou v celých mm.
  const clear = Math.round(center - t / 2 - lo);
  return lo + Math.min(Math.max(clear, MIN_SPACE), Math.floor(hi - lo - t - MIN_SPACE));
}

/** Prostřední poloha = dvě rovnoměrné přihrádky (drží i po změně skříně), jinak pevná světlost dílu `clear`. */
const sizesOf = (clear: number, whole: number, t: number, first: boolean): (number | null)[] => {
  if (Math.abs(clear - (whole - t) / 2) <= 0.5) return [null, null];
  return first ? [clear, null] : [null, clear];
};

const railZ = (t: SpaceRail, r: GridRect) => (t.kind === 'pullout' ? r.z1 : (t.z ?? r.z1 - BELOW_TOP));

/**
 * Díly přihrádky nad sebou (shora): police podle výšky dílů, výsuvné dolů, tyče do dílu, ve kterém visí.
 * `keepAll` = pevná deska žádnou nastavitelnou polici nenahradí, takže ubrání vrátí stejný počet.
 */
export function rowParts(
  sp: CabinetSpace,
  r: GridRect,
  parts: readonly GridRect[],
  keepAll = false,
): CabinetSpace[] {
  // Pevné desky nahradí tolik nastavitelných polic, zbytek se rozdělí mezi díly podle jejich výšky.
  let left = keepAll ? sp.shelves : Math.max(0, sp.shelves - (parts.length - 1));
  let height = parts.reduce((a, p) => a + p.z1 - p.z0, 0);
  const rails = sp.rails ?? [];
  return copies(sp, 'rows', parts.length).map((part, i) => {
    const p = parts[i] as GridRect;
    const last = i === parts.length - 1;
    const shelves = last ? left : Math.round((left * (p.z1 - p.z0)) / height);
    left -= shelves;
    height -= p.z1 - p.z0;
    const mine = rails.filter((t) => {
      const z = railZ(t, r);
      return (i === 0 || z < (parts[i - 1] as GridRect).z0) && (last || z >= p.z0);
    });
    const { rails: _r, ...bare } = part;
    return {
      ...bare,
      shelves,
      ...(sp.pullOuts !== undefined && { pullOuts: last ? sp.pullOuts : 0 }),
      ...(mine.length && { rails: mine }),
    };
  });
}

/** Rozdělí přihrádku na díly `children`; smazané dílce zůstanou smazané i v dílech, police v ručních výškách stojí. */
function divided(
  c: Cabinet,
  s: LaidSpace,
  dir: SplitDir,
  sizes: readonly (number | null)[],
  children: readonly CabinetSpace[],
  parts: readonly GridRect[],
): Cabinet | string {
  const placed = placedByPart(
    c,
    s.path,
    parts.map((rect, i) => ({ rect, path: [...s.path, i] })),
  );
  const kids = placed
    ? children.map((k, i) => ({
        ...k,
        shelves: placed[i]?.shelf.length ?? 0,
        ...(k.pullOuts !== undefined && { pullOuts: placed[i]?.pullout.length ?? 0 }),
      }))
    : children;
  const node: GridSplit<CabinetSpace> = { kind: 'split', dir, sizes, children: kids, bar: null };
  const pair = s.panel.front === 'doors' && dir === 'cols';
  const next = withTree(
    placed ? handShelves(c, s.path, placed) : c,
    replaceAt<CabinetSpace>(spacesOf(c), s.path, () => node),
    removedAfterSplit(c.removed, s.path, children.length, pair),
  );
  return typeof next === 'string' || !placed ? next : putShelves(next, placed);
}

/** Příčka s levou hranou v x. */
export function divideCols(c: Cabinet, s: LaidSpace, x: number): Cabinet | string {
  const [r, t] = [s.rect, barThickness(c)];
  return divided(c, s, 'cols', sizesOf(x - r.x0, r.x1 - r.x0, t, true), copies(s.panel, 'cols', 2), [
    { ...r, x1: x },
    { ...r, x0: x + t },
  ]);
}

/** Pevná police se spodní hranou v z. */
export function divideRows(c: Cabinet, s: LaidSpace, z: number): Cabinet | string {
  const [r, t] = [s.rect, barThickness(c)];
  const parts = [
    { ...r, z0: z + t },
    { ...r, z1: z },
  ];
  return divided(c, s, 'rows', sizesOf(z - r.z0, r.z1 - r.z0, t, false), rowParts(s.panel, r, parts), parts);
}

/** n stejně vzdálených desek naráz; `keepAll` viz rowParts. */
export function divideEqual(
  c: Cabinet,
  s: LaidSpace,
  dir: SplitDir,
  n: number,
  keepAll = false,
): Cabinet | string {
  const sizes = Array.from({ length: n + 1 }, () => null);
  const [r, t] = [s.rect, barThickness(c)];
  if (dir === 'cols') {
    // Police jdou přes celou šířku, dílům stačí rozsah výšek.
    const all = sizes.map(() => r);
    return divided(c, s, dir, sizes, copies(s.panel, 'cols', n + 1), all);
  }
  const h = (r.z1 - r.z0 - n * t) / (n + 1);
  const parts = sizes.map((_, i) => {
    const z1 = r.z1 - i * (h + t);
    return { ...r, z0: z1 - h, z1 };
  });
  return divided(c, s, dir, sizes, rowParts(s.panel, r, parts, keepAll), parts);
}
