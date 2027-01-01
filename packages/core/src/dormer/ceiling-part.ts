// Rovný podhled vikýře jako díl vikýře (docs/navrh-podkrovi-detaily.md 4): běžný podhled s `generator`, skladba jako
// podhled místnosti. Přepočítá se po každém příkazu, který změnil vikýř, místnost nebo její podhled; ručně upravený
// (zamčený) se nemění. Kde je stejně vysoký podhled místnosti, tvoří s ním jednu plochu (ceiling/solve.ts).
import { ceilingThickness, DEFAULT_CEILING_KEY } from '../ceiling/library.ts';
import { besideOf, ceilingBase, roomUnder, sharesSpace, solve, solvedCeiling } from '../ceiling/solve.ts';
import type { Ceiling, CeilingType } from '../ceiling/types.ts';
import { ensureCeilingType } from '../commands/ceiling/shared.ts';
import { withCeilingView } from '../commands/ceiling/view.ts';
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import { IFC_CLASS } from '../model/categories.ts';
import { keepSame } from '../model/same.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import { findRoof } from '../roof/queries.ts';
import type { Room } from '../room/types.ts';
import { flatCeilingRange, flatCeilingShape, type FlatCeilingShape } from './flat-ceiling.ts';
import { dormerGeometry } from './geometry.ts';
import type { Dormer } from './types.ts';

export const CEILING_KEY = 'ceiling';

/** Podhled, který patří vikýři. */
export const dormerCeiling = (m: Model, id: Id): Ceiling | undefined =>
  Object.values(m.ceilings).find((c) => c.generator?.generatorId === id);

/** Tloušťka desek, dokud projekt žádný podhled nemá (PO1). */
const DEFAULT_BOARD = 12.5;
/** Menší překryv s jiným podhledem je jen dotyk (mm²). */
const OVERLAP = 5e4;

export interface FlatCeiling extends FlatCeilingShape {
  readonly room: Room | null;
  /** Podlaha místnosti a spodní líc podhledu nad ±0,000 (mm). */
  readonly floor: number;
  readonly bottom: number;
  /** Meze světlé výšky (mm); mimo ně se použije krajní hodnota. */
  readonly min: number;
  readonly max: number;
  readonly type: CeilingType | undefined;
  readonly storeyId: Id;
}

/** Skladba podhledu místnosti, ke které se podhled vikýře přidá. */
function roomCeilingType(m: Model, d: Dormer, room: Room | null): CeilingType | undefined {
  const own = room
    ? Object.values(m.ceilings).find(
        (c) =>
          c.generator?.generatorId !== d.id &&
          sharesSpace(c, room) &&
          solvedCeiling(m, c.id)?.room?.id === room.id,
      )
    : undefined;
  if (own) return m.ceilingTypes[own.typeId];
  return Object.values(m.ceilingTypes).find((t) => t.source?.itemId === DEFAULT_CEILING_KEY);
}

/** Spočítaný rovný podhled vikýře, i když je vypnutý; null = vikýř nevychází. */
export function flatCeiling(m: Model, d: Dormer): FlatCeiling | null {
  const roof = findRoof(m, d.roofId);
  const g = roof && dormerGeometry(m, roof, d);
  if (!roof || !g || typeof g === 'string') return null;
  const at = { storeyId: roof.storeyId, status: d.status, variant: d.variant };
  // Místnost se hledá pod celým vikýřem, na výšce podhledu nezávisí.
  const under = planePolygon(flatCeilingShape(g, g.mainUnder + g.tanMain * g.vJoin).outline.points);
  const room = roomUnder(m, at, under);
  const { floor } = ceilingBase(m, at, room, under);
  const type = roomCeilingType(m, d, room);
  const range = flatCeilingRange(g, type ? ceilingThickness(type) : DEFAULT_BOARD);
  const [min, max] = [Math.ceil(range.min - floor - 1e-6), Math.floor(range.max - floor + 1e-6)];
  const clear = Math.min(max, Math.max(min, d.settings.clearHeight));
  const bottom = floor + clear;
  return { ...flatCeilingShape(g, bottom), room, floor, bottom, min, max, type, storeyId: roof.storeyId };
}

const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');

/** Proč zadaná světlá výška nejde; null = jde, nebo vikýř rovný podhled nemá. */
export function flatCeilingProblem(m: Model, d: Dormer): string | null {
  const c = d.settings.flatCeiling ? flatCeiling(m, d) : null;
  if (!c) return null;
  const { clearHeight } = d.settings;
  if (c.max < c.min) return 'Do vikýře se rovný podhled nevejde, zvětši výšku čela';
  if (clearHeight > c.max)
    return `Podhled by byl ve střeše vikýře: nejvyšší možná světlá výška je ${mm(c.max)} mm`;
  if (clearHeight < c.min)
    return `Podhled by byl pod šikminou střechy: nejnižší možná světlá výška je ${mm(c.min)} mm`;
  return null;
}

/** Upozornění, že je v místě podhledu vikýře podhled v jiné výšce (ručně nakreslený nebo podhled místnosti). */
export function flatCeilingWarning(m: Model, d: Dormer): string | null {
  const own = dormerCeiling(m, d.id);
  const c0 = d.settings.flatCeiling && !own?.generator?.locked ? flatCeiling(m, d) : null;
  if (c0 && c0.max < c0.min) return 'Rovný podhled se do vikýře nevejde, zvětši výšku čela';
  if (c0 && Math.abs(c0.bottom - c0.floor - d.settings.clearHeight) > 0.5)
    return `Podhled vikýře se zadanou výškou nevejde, je ve výšce ${mm(c0.bottom - c0.floor)} mm`;
  const s = own && solvedCeiling(m, own.id);
  if (!own || !s) return null;
  for (const c of Object.values(m.ceilings)) {
    if (c.id === own.id || c.generator || !besideOf(c, own)) continue;
    const x = solvedCeiling(m, c.id);
    const hit = x?.regions.find((r) => polygonsArea(intersectPolys(r.polygons, s.plan)) > OVERLAP);
    if (hit)
      return (
        `V místě podhledu vikýře je už jiný podhled se světlou výškou ${mm(hit.bottom - s.floor)} mm. ` +
        'Sjednoť výšky, nebo jeden z nich vypni'
      );
  }
  return null;
}

/** Z původního podhledu zůstane jen vzhled, ostatní se počítá. */
const lookOf = (c: Ceiling | undefined) => (c?.graphicOverride ? { graphicOverride: c.graphicOverride } : {});

function put(m: Model, d: Dormer, newId: IdGenerator): Model {
  const old = dormerCeiling(m, d.id);
  if (old?.generator?.locked) return m;
  const without = old ? { ...m, ceilings: omitIds(m.ceilings, [old.id]) } : m;
  const c = d.settings.flatCeiling ? flatCeiling(m, d) : null;
  if (!c || c.max < c.min) return without;
  const t = c.type ? { model: m, type: c.type } : ensureCeilingType(m, undefined, newId);
  const next: Ceiling = {
    ...lookOf(old),
    id: old?.id ?? newId(),
    ifcClass: IFC_CLASS.ceiling,
    category: 'ceiling',
    discipline: 'architecture',
    storeyId: c.storeyId,
    status: d.status,
    variant: d.variant,
    typeId: t.type.id,
    height: { from: 'floor', value: c.bottom - c.floor },
    outline: c.outline,
    generator: { generatorId: d.id, locked: false, key: CEILING_KEY },
  };
  // Celý podhled vikýře už tvoří stejně vysoký podhled místnosti.
  if (!solve({ ...without, ceilingTypes: t.model.ceilingTypes }, next)?.plan.length) return without;
  const kept = keepSame(old, next);
  if (kept === old) return m;
  return withCeilingView(
    { ...t.model, ceilings: { ...t.model.ceilings, [next.id]: kept } },
    c.storeyId,
    newId,
  );
}

const USED = [
  'dormers',
  'elements',
  'rooms',
  'ceilings',
  'ceilingTypes',
  'storeys',
  'roofTypes',
  'wallTypes',
  'dormerTypes',
  'compositions',
  'slabOpenings',
] as const;

/** Podhledy vikýřů po příkazu. */
export function followDormerCeilings(before: Model, after: Model, newId: IdGenerator): Model {
  const all = Object.values(after.dormers ?? {});
  const on = all.filter((d) => d.settings.flatCeiling || dormerCeiling(after, d.id));
  if (!on.length || USED.every((k) => before[k] === after[k])) return after;
  return on.reduce((m, d) => put(m, d, newId), after);
}
