// Příkazy instance okna / dveří (katalog okna-dveře 3–5, 21): vložit okno / dveře do stěny, dát
// výplň existujícímu otvoru, odebrat ji, obrátit stranu otvírání a levé / pravé.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { putOpenings } from '../../model/update.ts';
import { lengthAt, stationAt } from '../../opening/along.ts';
import type { Opening, OpeningSide } from '../../opening/types.ts';
import { allWalls, wallSection } from '../../wall/queries.ts';
import type { Wall } from '../../wall/types.ts';
import type { OpeningFill, WindowType } from '../../window/types.ts';
import { storedSill } from '../../opening/geometry.ts';
import { wallOf } from '../lookup.ts';
import { assertOpenings, OPENING_IDS, openingOf } from '../opening/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { resolveType, TEMPLATE_KEY } from './shared.ts';
import { isGlazedType } from '../../window/shading/facade.ts';
import { fillKind, nextTag } from '../../window/tags.ts';

/** Strana otvírání: líc blíž ke středu stěn podlaží (u obvodové stěny vnitřní líc). */
/**
 * Typ do stěny (Rozhodl Code 48, jako Revit / Archicad: o hostiteli rozhoduje typ): střešní okno jde jen do
 * střechy (roofWindow.place), z každé cesty – nástroj Okno, záměna typu, AI.
 */
function wallResolved(m: Model, p: { typeId?: Id; template?: string }, newId: () => Id) {
  const r = resolveType(m, p, newId);
  if (r.type.roof)
    fail(
      'invalid-params',
      `${r.type.mark} ${r.type.name} je střešní okno – jde jen do střechy (roofWindow.place)`,
    );
  return r;
}

export function defaultOpenSide(m: Model, wall: Wall, s: number): OpeningSide {
  const walls = allWalls(m).filter((w) => w.storeyId === wall.storeyId);
  const pts = walls.flatMap((w) => [w.path.start, w.path.end]);
  const c = pts.reduce((a, p) => ({ x: a.x + p.x / pts.length, y: a.y + p.y / pts.length }), { x: 0, y: 0 });
  const st = stationAt(wall.path, s);
  const f = wallSection(m, wall).faces;
  const toC = (c.x - st.point.x) * st.normal.x + (c.y - st.point.y) * st.normal.y;
  // Kladná normála míří k větším offsetům: líc s větším offsetem je blíž středu, když toC > 0.
  const refIsHigher = f.ref > f.opp;
  return toC >= 0 === refIsHigher ? 'ref' : 'opp';
}

const FILL_PROPS = {
  typeId: S.id,
  template: TEMPLATE_KEY,
  openSide: S.enumOf(
    ['ref', 'opp'],
    'líc stěny, na který se otvírá (u okna vnitřní); chybí = k vnitřku budovy',
  ),
  mirror: { type: 'boolean', description: 'zrcadlit: levé ↔ pravé' },
} as const;

interface PlaceParams {
  wallId: Id;
  typeId?: Id;
  template?: string;
  offset?: number;
  center?: Vec2;
  sill?: number;
  openSide?: OpeningSide;
  mirror?: boolean;
  status?: Status;
}

export const windowPlace = defineCommand<PlaceParams>({
  name: 'window.place',
  label: 'Okno / dveře',
  description:
    'Vloží okno nebo dveře do stěny: otvor ve velikosti typu s výplní. Typ = typeId z projektu, nebo ' +
    'template (šablona – při prvním použití se zkopíruje do projektu jako typ O1 / D1…). Poloha: offset = ' +
    'počátek otvoru od začátku referenční čáry (mm), nebo center = bod středu. Parapet výchozí z typu. ' +
    'openSide = líc, na který se otvírá (výchozí k vnitřku budovy), mirror = levé ↔ pravé. ' +
    'Vrací [id otvoru] (a id nového typu, když vznikl).',
  group: 'Okno',
  params: S.object(
    {
      wallId: S.id,
      ...FILL_PROPS,
      offset: S.number('mm od začátku stěny'),
      center: S.point,
      sill: S.number('parapet: spodní hrana nad úrovní podlaží (mm)'),
      status: S.enumOf(STATUSES, 'stav'),
    },
    ['wallId'],
  ),
  run(model, p, ctx) {
    const wall = wallOf(model, p.wallId);
    const r = wallResolved(model, p, ctx.newId);
    const t = r.type;
    const offset =
      p.offset ??
      (p.center
        ? lengthAt(wall.path, p.center) - t.width / 2
        : fail('invalid-params', 'Chybí offset nebo center'));
    const fill: OpeningFill = {
      typeId: t.id,
      openSide: p.openSide ?? defaultOpenSide(model, wall, offset + t.width / 2),
      mirror: p.mirror ?? false,
      tag: nextTag(r.model, t.kind),
    };
    const o: Opening = {
      id: ctx.newId(),
      ifcClass: 'IfcOpeningElement',
      category: 'opening',
      discipline: wall.discipline,
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId: wall.storeyId,
      hostId: wall.id,
      offset,
      width: t.width,
      height: t.height,
      sill: storedSill(model, wall, p.sill ?? t.sill),
      kind: 'through',
      depth: 150,
      side: 'ref',
      profile: { kind: 'rect' },
      fill,
    };
    return { model: assertOpenings(putOpenings(r.model, [o]), [o.id]), created: [o.id, ...r.created] };
  },
});

/** Otvor s výplní typu (rozměr z typu, střed zůstane). */
function filled(m: Model, o: Opening, t: WindowType, fill: Partial<OpeningFill>): Opening {
  const wall = wallOf(m, o.hostId);
  // Označení, typ popisky a její čára zůstanou při záměně typu stejného druhu.
  const same = o.fill && fillKind(m, o) === t.kind ? o.fill : undefined;
  const shading = o.fill?.shading;
  const openSide = fill.openSide ?? o.fill?.openSide ?? defaultOpenSide(m, wall, o.offset + o.width / 2);
  return {
    ...o,
    kind: 'through',
    width: t.width,
    height: t.height,
    offset: o.offset + (o.width - t.width) / 2,
    fill: {
      typeId: t.id,
      openSide,
      mirror: fill.mirror ?? o.fill?.mirror ?? false,
      // Nová výplň dostane nejmenší volné číslo.
      tag: same?.tag ? same.tag : nextTag(m, t.kind),
      ...(same?.labelTypes ? { labelTypes: same.labelTypes } : {}),
      ...(same?.tagLeader !== undefined ? { tagLeader: same.tagLeader } : {}),
      // Stínění kusu patří místu na fasádě: nesmaže ho ani záměna okna za balkonové dveře, jen vchod se nestíní.
      ...(shading !== undefined && (same || isGlazedType(t)) ? { shading } : {}),
    },
  };
}

export const openingSetFill = defineCommand<{
  openingIds: Id[];
  typeId?: Id;
  template?: string;
  openSide?: OpeningSide;
  mirror?: boolean;
}>({
  name: 'opening.setFill',
  label: 'Okno / dveře do otvoru',
  description:
    'Dá otvorům výplň – okno nebo dveře typu typeId (nebo ze šablony template); rozměr otvoru se ' +
    'přizpůsobí typu (střed zůstane), parapet zůstane. Také záměna typu existujícího okna.',
  group: 'Okno',
  params: S.object({ openingIds: OPENING_IDS, ...FILL_PROPS }, ['openingIds']),
  run(model, p, ctx) {
    const r = wallResolved(model, p, ctx.newId);
    const fill = {
      ...(p.openSide ? { openSide: p.openSide } : {}),
      ...(p.mirror !== undefined ? { mirror: p.mirror } : {}),
    };
    // Postupně, aby každé nové okno dostalo jiné označení.
    let m = r.model;
    for (const id of p.openingIds) m = putOpenings(m, [filled(m, openingOf(m, id), r.type, fill)]);
    return { model: assertOpenings(m, p.openingIds), created: r.created };
  },
});

export const openingRemoveFill = defineCommand<{ openingIds: Id[] }>({
  name: 'opening.removeFill',
  label: 'Odebrat okno / dveře',
  description: 'Odebere výplň: otvor zůstane prázdný (stejný rozměr).',
  group: 'Okno',
  params: S.object({ openingIds: OPENING_IDS }, ['openingIds']),
  run(model, p) {
    const ops = p.openingIds.map((id) => {
      const { fill: _f, ...rest } = openingOf(model, id);
      return rest;
    });
    return { model: putOpenings(model, ops) };
  },
});

export const openingFlipFill = defineCommand<{ openingIds: Id[]; side?: boolean; hand?: boolean }>({
  name: 'opening.flipFill',
  label: 'Obrátit okno / dveře',
  description:
    'Obrátí výplň: side = otvírání na druhý líc (dovnitř ↔ ven), hand = levé ↔ pravé. Bez parametrů obrátí stranu.',
  group: 'Okno',
  params: S.object({ openingIds: OPENING_IDS, side: { type: 'boolean' }, hand: { type: 'boolean' } }, [
    'openingIds',
  ]),
  run(model, p) {
    const side = p.side ?? !p.hand;
    const ops = p.openingIds.map((id) => {
      const o = openingOf(model, id);
      if (!o.fill) return fail('invalid', 'Otvor nemá okno ani dveře');
      const openSide: OpeningSide = side ? (o.fill.openSide === 'ref' ? 'opp' : 'ref') : o.fill.openSide;
      return { ...o, fill: { ...o.fill, openSide, mirror: p.hand ? !o.fill.mirror : o.fill.mirror } };
    });
    return { model: putOpenings(model, ops) };
  },
});
