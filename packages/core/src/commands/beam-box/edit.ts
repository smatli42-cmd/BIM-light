// Příkazy kaslíku na trám: rozměr, skladba, čela a konce; trámy a osa; smazání.
import { boxNotes } from '../../beam-box/check.ts';
import { carriedWidths } from '../../beam-box/part-widths.ts';
import { solvedBox } from '../../beam-box/solve.ts';
import type { BeamBox, BeamBoxHost } from '../../beam-box/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { omitIds } from '../../model/update.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { PART_WIDTHS_SCHEMA, withParts, type PartWidthProp } from './part-widths.ts';
import {
  beamBoxOf,
  BOX_IDS,
  BOX_SCHEMA,
  freeBeams,
  GROUP,
  putBoxes,
  withProps,
  type BoxProps,
} from './shared.ts';

const notesOf = (m: Model, ids: readonly Id[]) =>
  ids.flatMap((id) => {
    const s = solvedBox(m, id);
    return s ? boxNotes(m, s) : [];
  });

/** Kaslík s vlastní osou má šířku v ní, „podle trámu“ u něj není. */
function axisWidth(b: BeamBox, p: BoxProps): { box: BeamBox; props: BoxProps } {
  if (b.host.kind !== 'axis' || p.width === undefined) return { box: b, props: p };
  if (p.width === 'auto') return fail('invalid', 'Kaslík bez trámu má šířku jen zadanou');
  const { width, ...props } = p;
  return { box: { ...b, host: { ...b.host, width } }, props };
}

export const beamBoxUpdate = defineCommand<BoxProps & { beamBoxIds: Id[]; partWidths?: PartWidthProp[] }>({
  name: 'beamBox.update',
  label: 'Upravit kaslík na trám',
  description:
    'Změní kaslíky na trám: mezery, šířku, dno, skladbu, desky, parozábranu, čela, co k nim dojde v šikmině, a konce. Co není zadané, zůstane; ' +
    '"auto" vrátí hodnotu podle trámu nebo podhledu. Ručně zadaná hodnota zůstane i po posunu trámu. ' +
    'width platí po celé délce; kaslík s ocelí jen na kusu trámu má části a partWidths zadá šířku každé zvlášť.',
  group: GROUP,
  examples: [
    { beamBoxIds: ['BEAM_BOX_ID'], gapLeft: 10, gapRight: 40, gapBottom: 25 },
    { beamBoxIds: ['BEAM_BOX_ID'], width: 300, bottom: 'auto' },
    { beamBoxIds: ['BEAM_BOX_ID'], upToLeft: 'slope' },
    {
      beamBoxIds: ['BEAM_BOX_ID'],
      partWidths: [
        { beamIds: ['BEAM_ID'], width: 256 },
        { beamIds: ['BEAM_ID', 'STEEL_ID'], width: 437 },
      ],
    },
  ],
  params: S.object({ beamBoxIds: BOX_IDS, ...BOX_SCHEMA, partWidths: PART_WIDTHS_SCHEMA }, ['beamBoxIds']),
  run(model, p, ctx) {
    const { beamBoxIds, partWidths, ...all } = p;
    let m = model;
    for (const id of beamBoxIds) {
      const { box, props } = axisWidth(beamBoxOf(m, id), all);
      const next = withProps(m, box, props, ctx.newId);
      m = putBoxes(next.model, [partWidths ? withParts(next.model, next.box, partWidths) : next.box]);
    }
    return { model: m, notes: notesOf(m, beamBoxIds) };
  },
});

export const beamBoxSetHost = defineCommand<{
  beamBoxId: Id;
  beamIds?: Id[];
  start?: Vec2;
  end?: Vec2;
  depth?: number;
}>({
  name: 'beamBox.setHost',
  label: 'Trámy kaslíku',
  description:
    'Co kaslík obchází: beamIds = nový seznam trámů (přidat ocelový profil, vyřadit trám), nebo u kaslíku bez trámu jeho ' +
    'osa start a end (mm) a depth = hloubka dna pod podhledem.',
  group: GROUP,
  examples: [{ beamBoxId: 'BEAM_BOX_ID', beamIds: ['BEAM_ID', 'STEEL_ID'] }],
  params: S.object(
    {
      ...{ beamBoxId: S.id, start: S.point, end: S.point },
      beamIds: { type: 'array', items: S.id, minItems: 1, description: 'trámy, které kaslík obejde' },
      depth: { type: 'number', minimum: 20, maximum: 1500, description: 'hloubka dna pod podhledem (mm)' },
    },
    ['beamBoxId'],
  ),
  run(model, p) {
    const b = beamBoxOf(model, p.beamBoxId);
    const next = carriedWidths(solvedBox(model, b.id), model, { ...b, host: hostFor(model, b, p) });
    const m = putBoxes(model, [next]);
    return { model: m, notes: notesOf(m, [b.id]) };
  },
});

function hostFor(
  m: Model,
  b: BeamBox,
  p: { beamIds?: Id[]; start?: Vec2; end?: Vec2; depth?: number },
): BeamBoxHost {
  if (p.beamIds) {
    if (p.start || p.end || p.depth !== undefined)
      fail('invalid-params', 'Zadej beamIds, nebo osu, ne obojí');
    return { kind: 'beams', beamIds: freeBeams(m, p.beamIds, b.id).map((x) => x.id) };
  }
  if (b.host.kind !== 'axis') return fail('invalid', 'Kaslík drží trám; osu má jen kaslík bez trámu');
  const { start = b.host.start, end = b.host.end, depth = b.host.depth } = p;
  if (Math.hypot(end.x - start.x, end.y - start.y) < 100) fail('invalid', 'Osa kaslíku je kratší než 100 mm');
  return { ...b.host, start, end, depth };
}

export const beamBoxDelete = defineCommand<{ beamBoxIds: Id[] }>({
  name: 'beamBox.delete',
  label: 'Smazat kaslík na trám',
  description: 'Smaže kaslíky; podhled se nad trámem zase spojí, trám zůstane.',
  group: GROUP,
  params: S.object({ beamBoxIds: BOX_IDS }, ['beamBoxIds']),
  run(model, p) {
    p.beamBoxIds.forEach((id) => beamBoxOf(model, id));
    return { model: { ...model, beamBoxes: omitIds(model.beamBoxes, p.beamBoxIds) } };
  },
});
