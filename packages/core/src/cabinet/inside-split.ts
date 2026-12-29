// Dělení přihrádky deskou v daném místě (menu nábytku, Vnitřek): příčka nebo pevná police na poloze, ne jen
// v polovině. Nové dělení se vnoří do přihrádky, takže cesty sousedů, jejich spotřebiče a smazané dílce zůstanou.
import type { GridPath, GridRect, GridSplit, SplitDir } from '../panel-grid/types.ts';
import { replaceAt } from '../panel-grid/edit.ts';
import { handShelves, placedByPart, putShelves } from './inside-shelves.ts';
import { BELOW_TOP, type SpaceRail } from './rails.ts';
import { removedAfterSplit } from './removed.ts';
import { withFrontLooks } from './front-names.ts';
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

/**
 * Přihrádka `path` rozdělená na `node` s díly na místech `parts`: police v ručních výškách zůstanou stát, každá v dílu,
 * ve kterém je. Bez desky mezi díly (`bar` 0, dělí se jen čelo) se police vodorovným dělením vůbec nemění.
 */
export function withSplit(
  c: Cabinet,
  path: GridPath,
  node: GridSplit<CabinetSpace>,
  parts: readonly GridRect[],
  pair: boolean,
): Cabinet | string {
  const places = parts.map((rect, i) => ({ rect, path: [...path, i] }));
  const face = node.bar === 0 && node.dir === 'rows';
  const placed = placedByPart(c, path, places, face);
  const kids = node.children.map((k, i) =>
    placed && k.kind === 'panel'
      ? {
          ...k,
          shelves: placed[i]?.shelf.length ?? 0,
          ...(k.pullOuts !== undefined && { pullOuts: placed[i]?.pullout.length ?? 0 }),
        }
      : k,
  );
  const next = withTree(
    placed ? handShelves(c, path, placed, face) : c,
    replaceAt<CabinetSpace>(spacesOf(c), path, () => ({ ...node, children: kids })),
    removedAfterSplit(c.removed, path, node.children.length, pair),
  );
  if (typeof next === 'string') return next;
  const n = node.children.length;
  const looks = withFrontLooks(
    c,
    next,
    places.map((p, k) => ({ to: p.path, from: (i) => ({ path, i: pair ? (k < n / 2 ? 0 : 1) : i }) })),
  );
  return !placed || face ? looks : putShelves(looks, placed);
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
  const node: GridSplit<CabinetSpace> = { kind: 'split', dir, sizes, children, bar: null };
  return withSplit(c, s.path, node, parts, s.panel.front === 'doors' && dir === 'cols');
}

/** Místa n stejných dílů přihrádky s deskou `t` mezi nimi (vodorovně shora). */
export function equalParts(r: GridRect, dir: SplitDir, n: number, t: number): GridRect[] {
  // Police jdou přes celou šířku, sloupcům stačí rozsah výšek.
  if (dir === 'cols') return Array.from({ length: n }, () => r);
  const h = (r.z1 - r.z0 - (n - 1) * t) / n;
  return Array.from({ length: n }, (_, i) => {
    const z1 = r.z1 - i * (h + t);
    return { ...r, z0: z1 - h, z1 };
  });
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
  const parts = equalParts(r, dir, n + 1, t);
  if (dir === 'cols') return divided(c, s, dir, sizes, copies(s.panel, 'cols', n + 1), parts);
  return divided(c, s, dir, sizes, rowParts(s.panel, r, parts, keepAll), parts);
}
