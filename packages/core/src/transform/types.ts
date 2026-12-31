// Společná služba přesunu a kopie (pravidla-interakce: Přesun a kopie s pomocnou čarou – pro všechny prvky):
// posun je vektor 3D, každý druh prvku dodá „posunovač“ – jak se posunout o vektor, jak se zkopírovat a své
// úchyty (body pro přichycení základního a cílového bodu). Nový druh prvku = nový posunovač v registru.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CommandContext } from '../commands/types.ts';

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Klíče výběru v parametrech příkazů selection.move / selection.copy / selection.copyArray. */
export const SELECTION_KEYS = [
  'wallIds',
  'openingIds',
  'slabIds',
  'roofIds',
  'beamIds',
  'stairIds',
  'railingIds',
  'cabinetIds',
  'itemIds',
  'worktopIds',
  'footingIds',
  'ceilingIds',
  'beamBoxIds',
  'slabOpeningIds',
  'drainIds',
  'roomIds',
  'electroIds',
  'dimensionIds',
  'planLevelDimIds',
  'sectionIds',
  'draftIds',
  'symbolIds',
] as const;
export type SelectionKey = (typeof SELECTION_KEYS)[number];
export type SelectionIds = Partial<Record<SelectionKey, readonly Id[]>>;

/** Mapa původní id → id kopie, jedna pro každý vektor kopie (kóty se přepojí na kopie prvků). */
export type CopyMaps = Map<Id, Id>[];

export interface CopyOut {
  readonly model: Model;
  readonly created: readonly Id[];
}

export interface Mover {
  readonly key: SelectionKey;
  /** Název druhu prvku (hlášky). */
  readonly label: string;
  /** Posune prvky o vektor; složku, která u prvku nemá smysl (např. z u kóty), pomine. */
  move(model: Model, ids: readonly Id[], v: Vec3, ctx: CommandContext, sel: SelectionIds): Model;
  /** Kopie pro každý vektor; do `maps[i]` zapíše původní id → id kopie. Null = druh se nekopíruje. */
  copy:
    | ((
        model: Model,
        ids: readonly Id[],
        vs: readonly Vec3[],
        ctx: CommandContext,
        maps: CopyMaps,
        sel: SelectionIds,
      ) => CopyOut)
    | null;
  /** Úchyty prvku v prostoru (rohy, konce, středy) – body pro přichycení. */
  grips(model: Model, id: Id): Vec3[];
}

export const flat = (v: Vec3) => ({ x: v.x, y: v.y });
export const has = (ids: readonly Id[] | undefined, id: Id) => !!ids?.includes(id);
