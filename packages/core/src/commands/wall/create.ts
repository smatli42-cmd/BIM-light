// Příkaz: nová stěna (katalog kreslení, část 1). Napojení na jiné stěny vzniká v témže kroku.
import { endPoint, type Path, type PathEnd } from '../../geometry/index.ts';
import { REFERENCE_LINES } from '../../wall/types.ts';
import type { Model } from '../../model/types.ts';
import { connectionAt, crossingWalls, freeEndsOn, inwardDir } from '../../wall/auto-connect.ts';
import { resolveHeight, type HeightBinding } from '../../model/height.ts';
import { ATTACH_TOP_SCHEMA, attachNewTops, type NewTopAttach } from './attach-new.ts';
import { IFC_CLASS } from '../../model/categories.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { putElements, putRelations } from '../../model/update.ts';
import type { ConnectionType, WallConnection } from '../../relation/types.ts';
import { endToType, wallSection } from '../../wall/queries.ts';
import { touches } from '../../wall/touches.ts';
import { withTaper } from './taper.ts';
import type { ReferenceLine, Wall, WallSide } from '../../wall/types.ts';
import { storeyOf, wallOf, wallTypeOf } from '../lookup.ts';
import { PATH_SCHEMA, S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { assertPath, CONNECTION_SCHEMA, HEIGHT_SCHEMA, placedHeight } from './shared.ts';
import { FLAT_TOP } from '../../wall-height/top-profile.ts';

export interface WallCreateParams {
  storeyId: string;
  typeId: string;
  path: Path;
  side?: WallSide;
  referenceLine?: ReferenceLine;
  height?: HeightBinding;
  attachTop?: NewTopAttach;
  status?: Status;
  discipline?: string;
  connections?: { end: PathEnd; wallId: string; at: ConnectionType }[];
  /** Napojit konce bez zadaného napojení samočinně (roh / T), jako při kreslení myší. */
  autoConnect?: boolean;
  /** Lichoběžníková stěna: celková tloušťka na začátku a na konci (mm, STAV-steny-tvar). */
  thicknessStart?: number;
  thicknessEnd?: number;
  /**
   * Napojit stávající stěny: křížem X ty, které nová stěna protíná uprostřed, a v T volné konce, které na ní
   * leží (kreslení myší, plán stěn Z2, fronta DS2-4). Volné konce napojí i samotné `autoConnect`.
   */
  autoCross?: boolean;
}

/** Kříž X se stěnami, které nová stěna protíná uprostřed (plán stěn Z2). */
export function withCrossings(model: Model, wall: Wall, newId: () => string): Model {
  const rels = crossingWalls(model, wall.storeyId, wall.path, wall.id).map((other): WallConnection => ({
    id: newId(),
    kind: 'wall-connection',
    relating: { wallId: other, at: 'ATPATH' },
    related: { wallId: wall.id, at: 'ATPATH' },
  }));
  return rels.length ? putRelations(model, rels) : model;
}

/** T napojení volných konců stávajících stěn, které leží na nové stěně (fronta DS2-4). */
export function withFreeEnds(model: Model, wall: Wall, newId: () => string): Model {
  const rels = freeEndsOn(model, wall).map(({ wallId, end }): WallConnection => ({
    id: newId(),
    kind: 'wall-connection',
    relating: { wallId: wall.id, at: 'ATPATH' },
    related: { wallId, at: endToType(end) },
  }));
  return rels.length ? putRelations(model, rels) : model;
}

/** Zadaná napojení + samočinná pro konce, které žádné nemají. */
function withAuto(model: Model, wall: Wall, p: WallCreateParams) {
  const out = [...(p.connections ?? [])];
  if (!p.autoConnect) return out;
  const height = resolveHeight(model, wall.height);
  for (const end of ['start', 'end'] as const) {
    if (out.some((c) => c.end === end)) continue;
    const at = endPoint(p.path, end);
    const link = connectionAt(model, wall.storeyId, at, [], inwardDir(p.path, end), wall.status, height);
    if (link) out.push({ end, ...link });
  }
  return out;
}

/** Lichoběžník nové stěny ze zadaných celkových tlouštěk (chybí-li jedna, platí tloušťka typu). */
function taperOnCreate(model: Model, w: Wall, p: WallCreateParams): Wall {
  if (p.thicknessStart === undefined && p.thicknessEnd === undefined) return w;
  if (w.path.kind === 'arc' && Math.abs(w.path.bulge) > 1e-9)
    fail('invalid', 'Lichoběžníková stěna může být jen přímá (jako v Archicadu)');
  const t = wallSection(model, w).thickness;
  return withTaper(model, w, p.thicknessStart ?? t, p.thicknessEnd ?? t);
}

export const wallCreate = defineCommand<WallCreateParams>({
  name: 'wall.create',
  label: 'Stěna',
  description:
    'Nakreslí stěnu po referenční čáře (výchozí vnitřní líc, tloušťka doleva od směru kreslení). ' +
    'Napojení na jiné stěny (roh nebo T) zadej v connections, nebo autoConnect: true napojí konce ' +
    'ležící na volném konci jiné stěny (roh) nebo na jejím líci / ose (T) samo, jako při kreslení myší. ' +
    'Obojí napojí v T i volné konce stávajících stěn, které leží na nové stěně (nezáleží na pořadí kreslení). ' +
    'autoCross: true (výchozí jako autoConnect) napojí křížem X stěny, které nová stěna protíná uprostřed. ' +
    'Stěny, které se výškově nepotkávají, se samy nenapojí.',
  group: 'Stěna',
  icon: 'wall',
  shortcut: 'W',
  params: S.object(
    {
      storeyId: S.id,
      typeId: S.id,
      path: PATH_SCHEMA,
      side: S.enumOf(['left', 'right'], 'strana tloušťky vůči směru kreslení'),
      referenceLine: S.enumOf(
        REFERENCE_LINES,
        'referenční čára (face = líc u první vrstvy, opp-face = protilehlý líc)',
      ),
      height: HEIGHT_SCHEMA,
      attachTop: ATTACH_TOP_SCHEMA,
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
      discipline: { type: 'string' },
      connections: { type: 'array', items: CONNECTION_SCHEMA },
      autoConnect: { type: 'boolean', description: 'samočinné napojení konců (výchozí ne)' },
      thicknessStart: S.number('lichoběžníková stěna: celková tloušťka na začátku (mm)', {
        exclusiveMinimum: 0,
      }),
      thicknessEnd: S.number('lichoběžníková stěna: celková tloušťka na konci (mm)', { exclusiveMinimum: 0 }),
      autoCross: {
        type: 'boolean',
        description: 'kříž se stěnami, které nová protne (výchozí jako autoConnect)',
      },
    },
    ['storeyId', 'typeId', 'path'],
  ),
  run(model, p, ctx) {
    const storey = storeyOf(model, p.storeyId);
    wallTypeOf(model, p.typeId);
    assertPath(p.path);
    const plain: Wall = {
      id: ctx.newId(),
      ifcClass: IFC_CLASS.wall,
      category: 'wall',
      discipline: p.discipline ?? 'architecture',
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId: storey.id,
      typeId: p.typeId,
      path: p.path,
      referenceLine: p.referenceLine ?? 'face',
      side: p.side ?? 'left',
      height: placedHeight(model, storey.id, p.height),
      topProfile: FLAT_TOP,
    };
    const wall = taperOnCreate(model, plain, p);
    const relations: WallConnection[] = withAuto(model, wall, p).map((c) => {
      if (!touches(model, wall, c.end, wallOf(model, c.wallId), c.at))
        fail('invalid', 'Stěny se v tomto místě nestýkají');
      return {
        id: ctx.newId(),
        kind: 'wall-connection',
        relating: { wallId: c.wallId, at: c.at },
        related: { wallId: wall.id, at: endToType(c.end) },
      };
    });
    let m = putRelations(putElements(model, [wall]), relations);
    if (p.autoConnect || p.autoCross) m = withFreeEnds(m, wall, ctx.newId);
    if (p.autoCross ?? p.autoConnect) m = withCrossings(m, wall, ctx.newId);
    m = attachNewTops(m, [wall.id], p.attachTop);
    const created = Object.keys(m.relations).filter((id) => !model.relations[id]);
    return { model: m, created: [wall.id, ...created] };
  },
});
