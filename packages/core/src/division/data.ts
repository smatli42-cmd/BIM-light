// Čtení a kontrola uloženého dělení ploch místnosti (`room.coverings.divisions`): poškozený záznam se
// vynechá (hlásí ho celistvost), nová id čar a dílů, klíč počátku spárořezu dílu.
import type { Id } from '../ids/index.ts';
import type { Room } from '../room/types.ts';
import { faceKey, type FaceSide } from '../covering/types.ts';
import { fromFits } from './line.ts';
import {
  EMPTY_DIVISION,
  type Divider,
  type DividerAt,
  type DivisionPart,
  type SurfaceDivision,
} from './types.ts';

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

const BASE = ['start', 'end', 'floor', 'ceiling'];

/** Kontrola vazby: přípustná pro směr, u konců líce / podlahy / stropu d ≥ 0, u otvoru libovolné číslo. */
function atError(at: unknown, dir: 'v' | 'h', what: string): string | null {
  const x = at as Partial<DividerAt> | null | undefined;
  const okFrom =
    dir === 'v' ? 'start / end / opening:<id>:left|right|axis' : 'floor / ceiling / sill:<id> / head:<id>';
  if (!x || typeof x.from !== 'string' || !fromFits(dir, x.from) || !isNum(x.d))
    return `${what}: poloha musí být ${okFrom} a vzdálenost číslem`;
  if (BASE.includes(x.from) && x.d < 0) return `${what}: vzdálenost od ${x.from} musí být ≥ 0`;
  return null;
}

/** Kontrola čáry: id, směr, vazba podle směru (u šikmé dva body), dva konce. */
export function dividerError(d: Divider): string | null {
  const x = d as Partial<Divider> | null | undefined;
  if (typeof x?.id !== 'string' || !x.id) return 'Čára musí mít id';
  if (x.dir !== 'v' && x.dir !== 'h' && x.dir !== 'free')
    return `Čára ${x.id}: směr musí být v (svislá), h (vodorovná) nebo free (šikmá)`;
  if (x.dir === 'free') {
    if (!Array.isArray(x.pts) || x.pts.length !== 2) return `Šikmá čára ${x.id}: musí mít dva body pts`;
    for (const p of x.pts)
      for (const e of [atError(p?.u, 'v', `Čára ${x.id} bod u`), atError(p?.v, 'h', `Čára ${x.id} bod v`)])
        if (e) return e;
    if (!x.at || !isNum(x.at.d)) return `Čára ${x.id}: chybí vazba at`;
  } else {
    const e = atError(x.at, x.dir, `Čára ${x.id}`);
    if (e) return e;
  }
  if (!Array.isArray(x.ends) || x.ends.length !== 2 || x.ends.some((e) => typeof e !== 'string'))
    return `Čára ${x.id}: konce musí být dva odkazy (edge, zone:i, id čáry)`;
  if (x.run !== undefined && !(Number.isInteger(x.run) && x.run >= 0)) return `Čára ${x.id}: úsek ≥ 0`;
  return null;
}

/** Kontrola dílu: id, typ, podpisy buněk. */
export function partError(p: DivisionPart): string | null {
  const x = p as Partial<DivisionPart> | null | undefined;
  if (typeof x?.id !== 'string' || !x.id) return 'Díl musí mít id';
  if (x.typeId !== null && typeof x.typeId !== 'string') return `Díl ${x.id}: typ musí být id nebo null`;
  if (!Array.isArray(x.cells) || !x.cells.length || x.cells.some((c) => typeof c !== 'string'))
    return `Díl ${x.id}: musí mít aspoň jednu buňku`;
  if (x.run !== undefined && !(Number.isInteger(x.run) && x.run >= 0)) return `Díl ${x.id}: úsek ≥ 0`;
  return null;
}

/** Dělení plochy `key` (`wallId:strana`, `floor`, `ceiling`); poškozené čáry a díly vynechá. */
export function divisionAt(room: Room, key: string): SurfaceDivision {
  const d = room.coverings?.divisions?.[key];
  if (!d || typeof d !== 'object') return EMPTY_DIVISION;
  const dividers = Array.isArray(d.dividers) ? d.dividers.filter((x) => dividerError(x) === null) : [];
  const parts = Array.isArray(d.parts) ? d.parts.filter((x) => partError(x) === null) : [];
  return { dividers, parts };
}

export const divisionFor = (room: Room, wallId: Id, side: FaceSide): SurfaceDivision =>
  divisionAt(room, faceKey(wallId, side));

const nextId = (prefix: string, ids: readonly string[]) =>
  `${prefix}${ids.reduce((m, id) => Math.max(m, id.startsWith(prefix) ? Number(id.slice(1)) || 0 : 0), 0) + 1}`;

/** Další volné id čáry (`d1`, `d2`…). */
export const nextDividerId = (d: SurfaceDivision): string =>
  nextId(
    'd',
    d.dividers.map((x) => x.id),
  );

/** Další volné id dílu (`p1`, `p2`…); `taken` = další obsazená id (počátky spárořezu). */
export const nextPartId = (d: SurfaceDivision, taken: readonly string[] = []): string =>
  nextId('p', [...d.parts.map((x) => x.id), ...taken]);

/** Klíč počátku spárořezu dílu (`wallId:strana#p1`), stejný jako u dřívějších ploch přes zóny. */
export const partOriginKey = (key: string, partId: string): string => `${key}#${partId}`;
