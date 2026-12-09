// Příkazy vazby obrysu desky (základy 14, 16, 24; návrh deska-sleduje-stěny 3.4): navázat desku na místnost
// (každá funkce), na smyčku stěn, zrušit vazbu (všechny hrany odpojené = ruční deska) a obnovit ji (dotykem).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { pruneOutlineDimensions } from '../../dimension/outline-ref.ts';
import { relinkByContact } from '../../slab/contact-edges.ts';
import { detachedSegments } from '../../slab/edge-path.ts';
import { WALL_BOUNDARIES, type WallBoundary } from '../../slab/from-walls.ts';
import type { Slab } from '../../slab/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandResult } from '../types.ts';
import { checkWalls, linkShapeOrFail } from './create.ts';
import { slabOnWalls } from './on-walls.ts';
import { slabOf } from './shared.ts';

const put = (model: Model, s: Slab): CommandResult => ({
  model: pruneOutlineDimensions(putElements(model, [s])),
});

export const slabLinkRoom = defineCommand<{ slabId: Id; roomId: Id }>({
  name: 'slab.linkRoom',
  label: 'Navázat desku na místnost',
  description:
    'Naváže desku (podlahu, strop, podhled i nosnou desku) na místnost: obrys = obrys místnosti od líce ' +
    'k líci i s ostrovy, po posunu stěn se přepočítá. Vazby hran na stěny se tím nahradí.',
  group: 'Deska',
  params: S.object({ slabId: S.id, roomId: S.id }, ['slabId', 'roomId']),
  run(model, p) {
    const s = slabOf(model, p.slabId);
    const room = model.rooms[p.roomId] ?? fail('not-found', `Místnost ${p.roomId} neexistuje`);
    if (room.storeyId !== s.storeyId) fail('invalid', 'Místnost musí být ve stejném podlaží jako deska');
    const link = { kind: 'room' as const, roomId: room.id };
    const shape = linkShapeOrFail(model, link);
    const { holes: _h, edges: _e, ...rest } = s;
    const holes = shape.holes.length ? { holes: shape.holes } : {};
    return put(model, { ...rest, link, outline: [...shape.outline], ...holes });
  },
});

export const slabLinkWalls = defineCommand<{ slabId: Id; wallIds: Id[]; boundary?: WallBoundary }>({
  name: 'slab.linkWalls',
  label: 'Navázat desku na stěny',
  description:
    'Naváže obrys desky na stěny uzavřené smyčky bez ohledu na toleranci dotyku (boundary face = vnitřní ' +
    'líc, core = líc nosného jádra): každá stěna dá jednu navázanou hranu, obrys se z nich spočítá a po ' +
    'změně stěn přepočítá. Smazaná stěna hranu uvolní v poslední poloze.',
  group: 'Deska',
  params: S.object(
    {
      slabId: S.id,
      wallIds: { type: 'array', items: S.id, minItems: 2 },
      boundary: S.enumOf(WALL_BOUNDARIES, 'face = vnitřní líc, core = líc jádra'),
    },
    ['slabId', 'wallIds'],
  ),
  run(model, p) {
    const s = slabOf(model, p.slabId);
    checkWalls(model, p.wallIds, s.storeyId);
    return put(model, slabOnWalls(model, s, p.wallIds, p.boundary ?? 'face'));
  },
});

export const slabUnlink = defineCommand<{ slabIds: Id[] }>({
  name: 'slab.unlink',
  label: 'Zrušit vazbu desky',
  description:
    'Zruší vazbu desek na místnost i na stěny: obrys zůstane, jak je, a všechny hrany jsou odpojené (zámek – ' +
    'dotyk se stěnou je znovu nenaváže, dokud vazbu neobnoví slab.restoreLink).',
  group: 'Deska',
  params: S.object({ slabIds: { type: 'array', items: S.id, minItems: 1 } }, ['slabIds']),
  run(model, p) {
    const out = p.slabIds.map((id): Slab => {
      const { link: _l, ...rest } = slabOf(model, id);
      return { ...rest, edges: rest.outline.map(() => ({ detached: true })) };
    });
    return { model: putElements(model, out) };
  },
});

export const slabRestoreLink = defineCommand<{ slabId: Id; edge?: number }>({
  name: 'slab.restoreLink',
  label: 'Obnovit vazbu desky',
  description:
    'Obnoví vazbu odpojených hran desky (edge = index hrany podle dotazu slab.edges, bez něj celá deska): ' +
    'hrany se znovu navážou na stěny, kterých se dotýkají, a dál s nimi jdou. Vazby ostatních hran se ' +
    'přitom určí znovu dotykem – ručně navázaná hrana mimo dotyk (slab.setEdgeLink s offset) se uvolní.',
  group: 'Deska',
  params: S.object({ slabId: S.id, edge: { type: 'integer', minimum: 0 } }, ['slabId']),
  run(model, p) {
    const s = slabOf(model, p.slabId);
    if (s.link) return fail('invalid', 'Deska je vázaná na místnost (vazbu není co obnovit)');
    const edges = s.edges ?? [];
    if (p.edge !== undefined && p.edge >= edges.length) fail('invalid', `Deska má jen ${edges.length} hran`);
    const freed = edges.map((e, i) =>
      p.edge === undefined || i === p.edge ? (e.segments ? { segments: e.segments } : {}) : e,
    );
    const kept = p.edge === undefined ? [] : detachedSegments({ ...s, edges: freed });
    return put(model, relinkByContact(model, s, kept));
  },
});
