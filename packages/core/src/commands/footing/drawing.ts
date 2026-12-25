// Co má pas navíc v půdorysu a v detailu (návrh základů 3.10, etapa Z4): sklopený řez, vývody zemnicího pásku, izolace
// kusu ručně a posun poznámek, které si jinak najdou místo samy.
import { stripExtentOf, type FootingSolved } from '../../footing/foundation.ts';
import type { Footing, FoldedSection } from '../../footing/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { footingOf, footingTypeOf, GROUP, IDS_SCHEMA, putFootings } from './shared.ts';
import { stripOf } from './steps.ts';

const FOOTING_ID = { type: 'string' as const, description: 'pas (foundation.list)' };
const SECTION_ID = { type: 'string' as const, description: 'sklopený řez (foundation.list, foldedSections)' };
const AT = S.number('místo řezu od začátku pasu (mm)', { minimum: 0 });

function checkAt(m: Model, s: FootingSolved, at: number): void {
  const length = Math.round(stripExtentOf(m, s)?.length ?? 0);
  if (at < 0 || at > length) fail('invalid', `Místo musí ležet v pasu: 0 až ${length} mm od začátku`);
}

function withFolded(m: Model, f: Footing, list: readonly FoldedSection[]): Model {
  const { foldedSections: _o, ...rest } = f;
  return putFootings(m, [
    list.length ? { ...rest, foldedSections: [...list].sort((a, b) => a.at - b.at) } : rest,
  ]);
}

const foldedOf = (s: FootingSolved, id: Id): FoldedSection =>
  s.footing.foldedSections?.find((x) => x.id === id) ?? fail('not-found', `Sklopený řez ${id} pas nemá`);

export const footingAddFoldedSection = defineCommand<{ footingId: Id; at?: number }>({
  name: 'footing.addFoldedSection',
  label: 'Sklopený řez základem',
  description:
    'Do půdorysu základů nakreslí přes pas jeho příčný řez sklopený do roviny výkresu (šrafa a obrys částí): ' +
    'spodek leží v místě at, výšky jdou podél pasu. at = místo od začátku pasu (mm), chybí = uprostřed. ' +
    'Kreslí se sám z typu a výšek.',
  group: GROUP,
  examples: [{ footingId: 'FOOTING_ID', at: 3000 }],
  params: S.object({ footingId: FOOTING_ID, at: AT }, ['footingId']),
  run(model, p, ctx) {
    const s = stripOf(model, p.footingId);
    const at = p.at ?? Math.round((stripExtentOf(model, s)?.length ?? 0) / 2);
    checkAt(model, s, at);
    const item = { id: ctx.newId(), at };
    return {
      model: withFolded(model, s.footing, [...(s.footing.foldedSections ?? []), item]),
      created: [item.id],
    };
  },
});

export const footingUpdateFoldedSection = defineCommand<{ footingId: Id; sectionId: Id; at: number }>({
  name: 'footing.updateFoldedSection',
  label: 'Posunout sklopený řez',
  description: 'Posune sklopený řez podél pasu na vzdálenost at od jeho začátku (mm).',
  group: GROUP,
  examples: [{ footingId: 'FOOTING_ID', sectionId: 'SECTION_ID', at: 4500 }],
  params: S.object({ footingId: FOOTING_ID, sectionId: SECTION_ID, at: AT }, [
    'footingId',
    'sectionId',
    'at',
  ]),
  run(model, p) {
    const s = stripOf(model, p.footingId);
    const old = foldedOf(s, p.sectionId);
    checkAt(model, s, p.at);
    const list = (s.footing.foldedSections ?? []).map((x) => (x === old ? { ...x, at: p.at } : x));
    return { model: withFolded(model, s.footing, list) };
  },
});

export const footingRemoveFoldedSection = defineCommand<{ footingId: Id; sectionId: Id }>({
  name: 'footing.removeFoldedSection',
  label: 'Odebrat sklopený řez',
  description: 'Odebere sklopený řez z půdorysu základů; pas zůstane beze změny.',
  group: GROUP,
  params: S.object({ footingId: FOOTING_ID, sectionId: SECTION_ID }, ['footingId', 'sectionId']),
  run(model, p) {
    const s = stripOf(model, p.footingId);
    const gone = foldedOf(s, p.sectionId);
    return {
      model: withFolded(model, s.footing, s.footing.foldedSections?.filter((x) => x !== gone) ?? []),
    };
  },
});

export const footingSetEarthOutlets = defineCommand<{ footingId: Id; at: number[] }>({
  name: 'footing.setEarthOutlets',
  label: 'Vývody zemniče',
  description:
    'Místa vývodů zemnicího pásku z pasu (ke svodům hromosvodu, k rozvaděči): at = vzdálenosti od začátku pasu ' +
    '(mm), [] = žádné. V půdorysu základů je na každém kroužek. Pásek zapíná typ (footingType.update earthStrip).',
  group: GROUP,
  examples: [{ footingId: 'FOOTING_ID', at: [300, 8500] }],
  params: S.object({ footingId: FOOTING_ID, at: { type: 'array', items: AT, maxItems: 100 } }, [
    'footingId',
    'at',
  ]),
  run(model, p) {
    const s = stripOf(model, p.footingId);
    if (p.at.length && !s.type.earthStrip)
      fail(
        'invalid',
        `Typ ${s.type.mark} zemnicí pásek nemá – zapni ho v typu (footingType.update earthStrip)`,
      );
    p.at.forEach((at) => checkAt(model, s, at));
    const { earthOutlets: _o, ...rest } = s.footing;
    const list = [...new Set(p.at)].sort((a, b) => a - b);
    return { model: putFootings(model, [list.length ? { ...rest, earthOutlets: list } : rest]) };
  },
});

export const footingSetCovered = defineCommand<{ footingIds: Id[]; covered: boolean | null }>({
  name: 'footing.setCovered',
  label: 'Izolace základu',
  description:
    'Izolace základu (vrstvy cover v typu pasu) u těchto pasů: true = má ji, false = nemá, null = podle stěny (jen ' +
    'pod vnějšími stěnami).',
  group: GROUP,
  examples: [{ footingIds: ['FOOTING_ID'], covered: false }],
  params: S.object(
    {
      footingIds: IDS_SCHEMA,
      covered: { oneOf: [{ type: 'boolean' }, { type: 'null' }], description: 'null = podle stěny' },
    },
    ['footingIds', 'covered'],
  ),
  run(model, p) {
    const list = p.footingIds.map((id): Footing => {
      const f = footingOf(model, id);
      if (footingTypeOf(model, f.typeId).shape === 'pad') fail('invalid', 'Izolaci základu má jen pas');
      const { covered: _c, ...rest } = f;
      return p.covered === null ? rest : { ...rest, covered: p.covered };
    });
    return { model: putFootings(model, list) };
  },
});

const moved = <T extends { readonly noteOffset?: Vec2 }>(x: T, offset: Vec2 | null): T => {
  const { noteOffset: _n, ...rest } = x;
  return (offset ? { ...rest, noteOffset: offset } : rest) as T;
};

export const footingSetNoteOffset = defineCommand<{
  footingId: Id;
  openingId?: Id;
  stepId?: Id;
  offset: Vec2 | null;
}>({
  name: 'footing.setNoteOffset',
  label: 'Posunout poznámku základu',
  description:
    'Posune poznámku, kterou půdorys základů kreslí sám: popisek prostupu (openingId), rámeček s výškou spáry za ' +
    'odskokem (stepId), jinak rámeček prvního úseku pasu. offset = posun {x, y} v mm proti místu, které si poznámka ' +
    'najde sama; null = zpátky na něj. Popisky z foundation.annotate posouvá label.move.',
  group: GROUP,
  examples: [{ footingId: 'FOOTING_ID', openingId: 'OPENING_ID', offset: { x: 0, y: -400 } }],
  params: S.object(
    {
      footingId: FOOTING_ID,
      openingId: { type: 'string', description: 'prostup' },
      stepId: { type: 'string', description: 'odskok' },
      offset: { oneOf: [S.point, { type: 'null' }], description: 'posun v mm; null = automaticky' },
    },
    ['footingId', 'offset'],
  ),
  run(model, p) {
    const f = stripOf(model, p.footingId).footing;
    if (p.openingId && p.stepId) fail('invalid-params', 'Zadej buď prostup, nebo odskok');
    if (p.openingId && !f.openings?.some((x) => x.id === p.openingId))
      fail('not-found', `Prostup ${p.openingId} pas nemá`);
    if (p.stepId && !f.steps?.some((x) => x.id === p.stepId))
      fail('not-found', `Odskok ${p.stepId} pas nemá`);
    const change = <T extends { readonly id: Id; readonly noteOffset?: Vec2 }>(
      id: Id,
      list: readonly T[] = [],
    ) => list.map((x) => (x.id === id ? moved(x, p.offset) : x));
    const next: Footing = p.openingId
      ? { ...f, openings: change(p.openingId, f.openings) }
      : p.stepId
        ? { ...f, steps: change(p.stepId, f.steps) }
        : moved(f, p.offset);
    return { model: putFootings(model, [next]) };
  },
});

export const footingResetNotes = defineCommand<{ footingId: Id }>({
  name: 'footing.resetNotes',
  label: 'Vrátit poznámky základu na místo',
  description:
    'Zruší všechny ruční posuny poznámek pasu najednou (popisky prostupů a rámečky spáry, footing.setNoteOffset).',
  group: GROUP,
  params: S.object({ footingId: FOOTING_ID }, ['footingId']),
  run(model, p) {
    const f = stripOf(model, p.footingId).footing;
    const { steps, openings } = f;
    const next: Footing = {
      ...moved(f, null),
      ...(steps && { steps: steps.map((x) => moved(x, null)) }),
      ...(openings && { openings: openings.map((x) => moved(x, null)) }),
    };
    return { model: putFootings(model, [next]) };
  },
});

export const FOOTING_DRAWING_COMMANDS = [
  footingResetNotes,
  footingAddFoldedSection,
  footingUpdateFoldedSection,
  footingRemoveFoldedSection,
  footingSetEarthOutlets,
  footingSetCovered,
  footingSetNoteOffset,
] as const;
