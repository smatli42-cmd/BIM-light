// Příkazy dílů a čar dělení ploch (návrh `docs/navrh-deleni-ploch.md` 3.6): sloučení sousedních dílů
// (i do L, U), typ dílu, zrušení dílu, posun a smazání čáry. Rozhodl Code 4 (typ a počátek prvního vybraného)
// a 6 (po smazání čáry vyhraje větší díl).
import {
  mergeTargets,
  moveDivider,
  rebindDistance,
  removeDivider,
  unmergePart,
} from '../../division/edit.ts';
import type { DividerAt, FreePoint } from '../../division/types.ts';
import type { Id } from '../../ids/index.ts';
import { S, type JsonSchema } from '../schema.ts';
import { FROM } from './division.ts';
import { defineCommand, fail } from '../types.ts';
import { checkType, TYPE_ID } from './assign.ts';
import { faceCtx, GROUP, must, putDivision, SURFACE, targetOf } from './division-ctx.ts';

type Face = { roomId: Id; surface: string };
const FACE = { roomId: S.id, surface: SURFACE };
const PART_ID = { type: 'string', description: 'id dílu (p1, p2…)' } as const;
const DIVIDER_ID = { type: 'string', description: 'id čáry (d1, d2… z covering.division)' } as const;

export const coveringMergeParts = defineCommand<
  Face & { run?: number; parts?: string[]; cells?: string[]; typeId?: Id | null }
>({
  name: 'covering.mergeParts',
  label: 'Sloučit díly',
  description:
    'Sloučí díly plochy (parts = id dílů) a buňky zón (cells = podpisy z covering.division) do jednoho dílu ' +
    'libovolného tvaru (L, U). Musí spolu sousedit hranou (ne jen rohem) a ležet na jednom úseku. Díl dostane ' +
    'id, typ a počátek spárořezu prvního dílu v parts (typeId ho přepíše); ostatní díly a jejich počátky ' +
    'zaniknou. Vnitřní čáry se nekreslí. Sousedy dílu ukáže covering.division › parts.neighbours.',
  group: GROUP,
  params: S.object(
    {
      ...FACE,
      run: { type: 'integer', minimum: 0, description: 'úsek líce buněk (výchozí 0)' },
      parts: { type: 'array', items: PART_ID, description: 'id dílů v pořadí (první dá typ a počátek)' },
      cells: { type: 'array', items: { type: 'string' }, description: 'podpisy buněk zón bez dílu' },
      typeId: TYPE_ID,
    },
    ['roomId', 'surface'],
  ),
  examples: [{ roomId: 'ROOM_ID', surface: 'WALL_ID:ref', parts: ['p1', 'p2', 'p3'] }],
  run(model, p) {
    if (p.typeId !== undefined) checkType(model, p.typeId);
    const c = faceCtx(model, p.roomId, p.surface);
    const targets = [
      ...(p.parts ?? []).map((part) => targetOf(c, { part })),
      ...(p.cells ?? []).map((cell) => targetOf(c, { cell, ...(p.run !== undefined && { run: p.run }) })),
    ];
    if (targets.length < 2) fail('invalid-params', 'Vyberte aspoň dva díly nebo buňky');
    const r = must(mergeTargets(c.division, c.exts, targets, p.typeId));
    return { model: putDivision(model, c, r.division, [...r.removed, ...r.created]), created: r.created };
  },
});

export const coveringSetPart = defineCommand<Face & { partId: string; typeId: Id | null }>({
  name: 'covering.setPart',
  label: 'Typ dílu',
  description:
    'Nastaví typ úpravy dílu plochy (štětec, info box): partId z covering.division, typeId (null = bez úpravy).',
  group: GROUP,
  params: S.object({ ...FACE, partId: PART_ID, typeId: TYPE_ID }, ['roomId', 'surface', 'partId', 'typeId']),
  run(model, p) {
    checkType(model, p.typeId);
    const c = faceCtx(model, p.roomId, p.surface);
    const part =
      c.division.parts.find((x) => x.id === p.partId) ?? fail('not-found', `Díl ${p.partId} neexistuje`);
    if (part.typeId === p.typeId) fail('invalid', 'Díl už ten typ má');
    const parts = c.division.parts.map((x) => (x.id === part.id ? { ...x, typeId: p.typeId } : x));
    return { model: putDivision(model, c, { ...c.division, parts }) };
  },
});

export const coveringUnmergePart = defineCommand<Face & { partId?: string; partIds?: string[] }>({
  name: 'covering.unmergePart',
  label: 'Zrušit dělení dílu',
  description:
    'Zruší díl plochy: jeho buňky dostanou zase typ své zóny, počátek spárořezu dílu se smaže a čáry, které ' +
    'pak nic nedělí, zmizí. partIds = víc dílů najednou (jeden krok Zpět).',
  group: GROUP,
  params: S.object(
    {
      ...FACE,
      partId: PART_ID,
      partIds: { type: 'array', items: PART_ID, minItems: 1, description: 'víc dílů najednou' },
    },
    ['roomId', 'surface'],
  ),
  run(model, p) {
    const ids = p.partIds ?? (p.partId !== undefined ? [p.partId] : []);
    if (!ids.length) fail('invalid-params', 'Zadej partId nebo partIds');
    const c = faceCtx(model, p.roomId, p.surface);
    let division = c.division;
    const removed: string[] = [];
    for (const id of ids) {
      const r = must(unmergePart(division, c.exts, id));
      division = r.division;
      removed.push(...r.removed);
    }
    return { model: putDivision(model, c, division, removed) };
  },
});

const AT: JsonSchema = {
  type: 'object',
  required: ['from', 'd'],
  additionalProperties: false,
  properties: { from: FROM, d: { type: 'number' } },
};

export const coveringMoveDivider = defineCommand<
  Face & { dividerId: string; d?: number; from?: DividerAt['from']; pts?: [FreePoint, FreePoint] }
>({
  name: 'covering.moveDivider',
  label: 'Posunout dělicí čáru',
  description:
    'Posune dělicí čáru plochy: d (mm) od from (svislá start / end líce nebo opening:<id>:left|right|axis, ' +
    'vodorovná floor / ceiling nebo sill:<id> / head:<id>; bez from zůstane dosavadní vazba). Jen from bez d ' +
    'změní vazbu a čáru nechá na místě (d se přepočte – tak se čára naváže na otvor a půjde s ním). Šikmá ' +
    'čára: pts = dva body [{u: {from, d}, v: {from, d}}, …]. Díly po obou stranách se změní spolu.',
  group: GROUP,
  params: S.object(
    {
      ...FACE,
      dividerId: DIVIDER_ID,
      d: { type: 'number', description: 'mm od from (od konce líce, podlahy a stropu ≥ 0)' },
      from: FROM,
      pts: {
        type: 'array',
        minItems: 2,
        maxItems: 2,
        description:
          'šikmá čára: dva body s vazbou (u od start / end / otvoru, v od floor / ceiling / parapetu)',
        items: {
          type: 'object',
          required: ['u', 'v'],
          additionalProperties: false,
          properties: { u: AT, v: AT },
        },
      },
    },
    ['roomId', 'surface', 'dividerId'],
  ),
  run(model, p) {
    const c = faceCtx(model, p.roomId, p.surface);
    const old =
      c.division.dividers.find((x) => x.id === p.dividerId) ??
      fail('not-found', `Čára ${p.dividerId} neexistuje`);
    if (old.dir === 'free') {
      if (!p.pts) fail('invalid-params', 'Šikmá čára se posouvá body pts');
      if (JSON.stringify(p.pts) === JSON.stringify(old.pts)) fail('invalid', 'Čára se nemění');
      const r = must(moveDivider(c.division, c.exts, p.dividerId, p.pts[0].u, p.pts));
      return { model: putDivision(model, c, r.division, r.removed) };
    }
    const from = p.from ?? old.at.from;
    const at = { from, d: p.d ?? rebindDistance(old, c.exts[old.run ?? 0], from) };
    if (['start', 'end', 'floor', 'ceiling'].includes(from) && at.d < 0)
      fail('invalid-params', 'Vzdálenost od konce líce, podlahy a stropu musí být ≥ 0');
    if (at.from === old.at.from && at.d === old.at.d) fail('invalid', 'Čára se nemění');
    const r = must(moveDivider(c.division, c.exts, p.dividerId, at));
    return { model: putDivision(model, c, r.division, r.removed) };
  },
});

export const coveringRemoveDivider = defineCommand<Face & { dividerId: string }>({
  name: 'covering.removeDivider',
  label: 'Smazat dělicí čáru',
  description:
    'Smaže dělicí čáru plochy; buňky po obou stranách se spojí a dostane je díl, který v nich měl větší plochu.',
  group: GROUP,
  params: S.object({ ...FACE, dividerId: DIVIDER_ID }, ['roomId', 'surface', 'dividerId']),
  run(model, p) {
    const c = faceCtx(model, p.roomId, p.surface);
    const r = must(removeDivider(c.division, c.exts, p.dividerId));
    return { model: putDivision(model, c, r.division, r.removed) };
  },
});
