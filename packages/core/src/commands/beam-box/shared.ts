// Společné pro příkazy kaslíku na trám: vyhledání, popis údajů a jejich zápis do záznamu.
import { beamsProblem } from '../../beam-box/hull.ts';
import {
  BOX_BOARDS,
  BOX_WIDTH,
  FACE_MODES,
  MAX_BOX_GAP,
  UP_TO_MODES,
  type BeamBox,
  type BeamBoxFace,
  type BeamBoxUpTo,
} from '../../beam-box/types.ts';
import type { Beam } from '../../beam/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { ROOF_MATERIALS } from '../../roof/library.ts';
import { beamOf } from '../beam/shared.ts';
import { ensureCeilingType, TYPE_SCHEMA } from '../ceiling/shared.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';

export const GROUP = 'Podhledy';
/** Slovo v parametru, které vrátí hodnotu na „podle trámu“ nebo „podle podhledu“. */
export const AUTO = 'auto';

/** Číslo, nebo `auto` = zrušit ruční hodnotu. */
type OrAuto<T> = T | typeof AUTO;

export interface BoxProps {
  gap?: number;
  gapLeft?: number;
  gapRight?: number;
  gapBottom?: number;
  width?: OrAuto<number>;
  bottom?: OrAuto<number>;
  typeId?: string;
  boards?: OrAuto<{ count: number; thickness: number }>;
  vapour?: OrAuto<boolean>;
  faceLeft?: BeamBoxFace;
  faceRight?: BeamBoxFace;
  upToLeft?: BeamBoxUpTo;
  upToRight?: BeamBoxUpTo;
  startOffset?: OrAuto<number>;
  endOffset?: OrAuto<number>;
}

const auto = { type: 'string' as const, enum: [AUTO] };
const gap = (what: string) => ({
  ...{ type: 'number' as const, minimum: 0, maximum: MAX_BOX_GAP },
  description: `mezera mezi trámem a obložením ${what} (mm)`,
});
const face = (side: string) =>
  S.enumOf(
    FACE_MODES,
    `čelo ${side} ve směru osy trámu: auto = podle sousedního podhledu (u šikminy žádné), yes, no`,
  );

const upTo = (side: string) =>
  S.enumOf(
    UP_TO_MODES,
    `co dojde k čelu ${side} v šikmině, která od kaslíku stoupá: ceiling = rovný strop se ke kaslíku protáhne (výchozí), ` +
      'slope = šikmina pokračuje až k čelu a kaslík z ní vystoupí jen jako schod',
  );

export const BOX_SCHEMA = {
  gap: gap('na všech stranách stejně, výchozí 10'),
  gapLeft: gap('vlevo ve směru osy trámu'),
  gapRight: gap('vpravo'),
  gapBottom: gap('dole'),
  width: {
    description: 'vnější šířka kaslíku (mm), rozdíl se rozdělí na obě strany; auto = podle trámu',
    oneOf: [{ type: 'number' as const, minimum: BOX_WIDTH.min, maximum: BOX_WIDTH.max }, auto],
  },
  bottom: {
    description: 'výška dna nad úrovní podlaží (mm); auto = podle trámu',
    oneOf: [{ type: 'number' as const }, auto],
  },
  typeId: {
    ...TYPE_SCHEMA,
    description: `skladba obložení: ${TYPE_SCHEMA.description}; auto = jako sousední podhled`,
  },
  boards: {
    description: 'vlastní počet a tloušťka desek (mm) místo desek skladby; auto = podle skladby',
    oneOf: [
      S.object(
        {
          count: { type: 'integer', minimum: 1, maximum: BOX_BOARDS.count },
          thickness: { type: 'number', minimum: BOX_BOARDS.min, maximum: BOX_BOARDS.max },
        },
        ['count', 'thickness'],
      ),
      auto,
    ],
  },
  vapour: {
    description: 'parozábrana za deskami: true, false; auto = jako sousední podhled',
    oneOf: [{ type: 'boolean' as const }, auto],
  },
  faceLeft: face('vlevo'),
  faceRight: face('vpravo'),
  upToLeft: upTo('vlevo'),
  upToRight: upTo('vpravo'),
  startOffset: {
    description: 'odsazení začátku kaslíku od začátku trámu (mm, kladné = kratší); auto = podle trámu a stěn',
    oneOf: [{ type: 'number' as const }, auto],
  },
  endOffset: {
    description: 'odsazení konce kaslíku od konce trámu (mm, kladné = kratší); auto = podle trámu a stěn',
    oneOf: [{ type: 'number' as const }, auto],
  },
};

export const BOX_IDS = {
  ...{ type: 'array' as const, minItems: 1, items: S.id },
  description: 'kaslíky (beamBox.list)',
};

export const beamBoxOf = (m: Model, id: Id): BeamBox =>
  m.beamBoxes[id] ?? fail('not-found', `Kaslík ${id} neexistuje`);

export const putBoxes = (m: Model, list: readonly BeamBox[]): Model => ({
  ...m,
  beamBoxes: { ...m.beamBoxes, ...Object.fromEntries(list.map((b) => [b.id, b])) },
});

/** Trámy, které jde obejít jedním kaslíkem a ještě žádný nemají. */
export function freeBeams(m: Model, ids: readonly Id[], own?: Id): Beam[] {
  const beams = [...new Set(ids)].map((id) => beamOf(m, id));
  const problem = beamsProblem(m, beams);
  if (problem) fail('invalid', problem);
  const taken = Object.values(m.beamBoxes).find(
    (b) => b.id !== own && b.host.kind === 'beams' && b.host.beamIds.some((id) => ids.includes(id)),
  );
  if (taken) fail('invalid', 'Trám už kaslík má');
  return beams;
}

/** Tloušťka parozábrany jako ve skladbách střech (mm). */
const VAPOUR = 1;

/** Parozábrana projektu, jinak kopie z knihovny materiálů střech. */
function vapourOf(m: Model, newId: IdGenerator): { model: Model; vapour: BeamBox['vapour'] } {
  const lib = ROOF_MATERIALS.find((x) => x.id === 'mat-roof-vapour');
  const own = Object.values(m.materials).find((x) => x.name === lib?.name);
  if (own) return { model: m, vapour: { materialId: own.id, thickness: VAPOUR } };
  if (!lib) return { model: m, vapour: false };
  const made = { ...lib, id: newId() };
  return {
    model: { ...m, materials: { ...m.materials, [made.id]: made } },
    vapour: { materialId: made.id, thickness: VAPOUR },
  };
}

const without = <K extends keyof BeamBox>(b: BeamBox, key: K): BeamBox => {
  const { [key]: _gone, ...rest } = b;
  return rest as BeamBox;
};

/** Zapíše zadané údaje; co není zadané, zůstane. `auto` ruční hodnotu zruší. */
export function withProps(
  m: Model,
  b: BeamBox,
  p: BoxProps,
  newId: IdGenerator,
): { model: Model; box: BeamBox } {
  let model = m;
  let box: BeamBox = {
    ...b,
    gaps: {
      left: p.gapLeft ?? p.gap ?? b.gaps.left,
      right: p.gapRight ?? p.gap ?? b.gaps.right,
      bottom: p.gapBottom ?? p.gap ?? b.gaps.bottom,
    },
    faces: { left: p.faceLeft ?? b.faces.left, right: p.faceRight ?? b.faces.right },
  };
  for (const key of ['width', 'bottom', 'boards'] as const) {
    const v = p[key];
    if (v !== undefined) box = v === AUTO ? without(box, key) : { ...box, [key]: v };
  }
  // Šířka pro celou délku ruší šířky částí, ať žádná nezůstane schovaná.
  if (p.width !== undefined) box = without(box, 'partWidths');
  if (p.typeId === AUTO) box = without(box, 'typeId');
  else if (p.typeId !== undefined) {
    const t = ensureCeilingType(model, p.typeId, newId);
    [model, box] = [t.model, { ...box, typeId: t.type.id }];
  }
  if (p.vapour === AUTO) box = without(box, 'vapour');
  else if (p.vapour === false) box = { ...box, vapour: false };
  else if (p.vapour) {
    const v = vapourOf(model, newId);
    [model, box] = [v.model, { ...box, vapour: v.vapour ?? false }];
  }
  return { model, box: withUpTo(withEnds(box, p), p) };
}

/** Zapisuje se jen odchylka od výchozího rovného stropu. */
function withUpTo(b: BeamBox, p: BoxProps): BeamBox {
  if (!p.upToLeft && !p.upToRight) return b;
  const left = (p.upToLeft ?? b.upTo?.left) === 'slope';
  const right = (p.upToRight ?? b.upTo?.right) === 'slope';
  const rest = without(b, 'upTo');
  if (!left && !right) return rest;
  return { ...rest, upTo: { ...(left && { left: 'slope' }), ...(right && { right: 'slope' }) } };
}

function withEnds(b: BeamBox, p: BoxProps): BeamBox {
  if (p.startOffset === undefined && p.endOffset === undefined) return b;
  const pick = (v: OrAuto<number> | undefined, was: number | undefined) =>
    v === undefined ? was : v === AUTO ? undefined : v;
  const [start, end] = [pick(p.startOffset, b.ends?.start), pick(p.endOffset, b.ends?.end)];
  const rest = without(b, 'ends');
  if (start === undefined && end === undefined) return rest;
  return { ...rest, ends: { ...(start !== undefined && { start }), ...(end !== undefined && { end }) } };
}
