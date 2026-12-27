// Příkaz rychlého skládání skříně (pokyn uživatele 2026-12-27): klik na ikonu přidá jednu příčku, polici nebo tyč,
// Ctrl nebo Shift + klik jednu ubere a zbylé jsou vždy rovnoměrně. Výpočet: cabinet/inside-step.ts.
import { stepInside, stepPlaces, STEP_KINDS, STEP_NAMES, type StepKind } from '../../cabinet/inside-step.ts';
import { cabinetRails } from '../../cabinet/rails.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { slotOf } from '../../item/mount-types.ts';
import type { Model } from '../../model/types.ts';
import type { GridPath } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { withSlots } from './inside.ts';
import { cabinetOf, corpusOf, GROUP, putCabinet, withAttached } from './shared.ts';

/** Dílce a tyče, které ve skříni dřív nebyly; deska řady první. */
function newParts(before: Cabinet, after: Cabinet): string[] {
  const had = new Set([...before.boards.map((b) => b.id), ...cabinetRails(before).map((r) => r.id)]);
  const boards = after.boards.filter((b) => !had.has(b.id));
  const bar = (b: { gen?: string }) => (b.gen?.startsWith('bar:') ? 0 : 1);
  const ids = [...boards].sort((a, b) => bar(a) - bar(b)).map((b) => b.id);
  return [
    ...ids,
    ...cabinetRails(after)
      .map((r) => r.id)
      .filter((r) => !had.has(r)),
  ];
}

export const cabinetStepInside = defineCommand<{
  cabinetId: Id;
  kind: StepKind;
  paths?: GridPath[];
  remove?: boolean;
}>({
  name: 'cabinet.stepInside',
  label: 'Přidat nebo ubrat ve skříni',
  description:
    'Rychlé skládání skříně cabinetId: přidá jednu věc kind doprostřed přihrádek paths a zbylé srovná, takže ' +
    'opakované volání se stejnou cestou dá 1, 2, 3… věci vždy ve stejných roztečích. divider příčka a fixedShelf ' +
    'pevná police přidají přihrádku do řady (3× divider = 4 stejné šířky), frontSplit rozdělí jen čelo nad sebou, ' +
    'shelf nastavitelná a pullout výsuvná police, rail šatní tyč pod horní deskou, railPair dvě tyče nad sebou, ' +
    'railPullout výsuvná tyč. paths = cesty přihrádek nebo celých řad z cabinet.spaces, chybí = celá skříň ' +
    '([[]]); u řady jiného směru dostane věc každá přihrádka. remove = true jednu ubere (přednostně prázdnou ' +
    'přihrádku vpravo / dole) a zbylé srovná. Obsah ostatních přihrádek zůstane. Vrací id nových dílců. Věc na ' +
    'přesné místo dá cabinet.addInside.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      kind: S.enumOf(STEP_KINDS, STEP_KINDS.map((k) => `${k} ${STEP_NAMES[k]}`).join(', ')),
      paths: {
        type: 'array',
        items: { type: 'array', items: { type: 'integer', minimum: 0 } },
        description: 'cesty přihrádek nebo řad; výchozí [[]] = celá skříň',
      },
      remove: { type: 'boolean', description: 'true = ubrat jednu' },
    },
    ['cabinetId', 'kind'],
  ),
  examples: [
    { cabinetId: '<id skříně>', kind: 'divider' },
    { cabinetId: '<id skříně>', kind: 'shelf', paths: [[0], [1]] },
    { cabinetId: '<id skříně>', kind: 'divider', remove: true },
  ],
  run(model, { cabinetId, kind, paths = [[]], remove }) {
    const before = corpusOf(model, cabinetId);
    let [m, why, done]: [Model, string, number] = [model, '', 0];
    for (const path of stepPlaces(before, kind, paths)) {
      const slots = Object.values(m.items).flatMap((it) => slotOf(it) ?? []);
      const inside = (at: GridPath, p: GridPath) => at.every((v, i) => p[i] === v);
      const busy = (p: GridPath) => slots.some((s) => s.cabinetId === cabinetId && inside(p, s.path));
      const r = stepInside(cabinetOf(m, cabinetId), { kind, path, remove, busy });
      if (typeof r === 'string') why ||= r;
      else {
        done++;
        m = putCabinet(m, r.cabinet);
        if (r.moves) m = withSlots(m, cabinetId, r.moves);
      }
    }
    if (!done) fail('invalid', why || 'Nejdřív vyber přihrádku');
    const out = withAttached(m, before);
    return { model: out, created: newParts(before, cabinetOf(out, cabinetId)) };
  },
});
