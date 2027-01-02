// Příkazy výškové kóty v řezu (ČSN 01 3420; Revit Spot Elevation): vložení na úroveň podlaží nebo hranu
// prvku, posun praporku, úprava (nad / pod hranou, absolutní, vrstva, zámek), smazání. Undo jako vše.
import type { Id } from '../../ids/index.ts';
import {
  LEVEL_MARKERS,
  type LevelArmSide,
  type LevelDimension,
  type LevelMarker,
  type LevelRef,
} from '../../level-dim/types.ts';
import { levelDimX } from '../../level-dim/opening.ts';
import { levelZ } from '../../level-dim/value.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { sectionOf } from '../section/section.ts';
import { sectionAnnotationLayer } from '../section/annotation-layer.ts';
import { storedAt } from '../../level-dim/opening.ts';
import { ARROW_RISE } from '../../level-dim/types.ts';

export const REF: JsonSchema = {
  oneOf: [
    S.object({ kind: { type: 'string', enum: ['storey'] }, storeyId: S.id }, ['kind', 'storeyId']),
    S.object(
      {
        kind: { type: 'string', enum: ['edge'] },
        elementId: S.id,
        edge: S.enumOf(['top', 'bottom', 'axis'], 'hrana (axis = osa, jen trám)'),
      },
      ['kind', 'elementId', 'edge'],
    ),
    S.object({ kind: { type: 'string', enum: ['terrain'] }, z: S.number('mm k ±0,000') }, ['kind', 'z']),
    S.object(
      {
        kind: { type: 'string', enum: ['opening'] },
        openingId: S.id,
        edge: S.enumOf(['sill', 'head'], 'parapet / nadpraží'),
      },
      ['kind', 'openingId', 'edge'],
    ),
    S.object(
      { kind: { type: 'string', enum: ['draft'] }, draftId: S.id, vertex: { type: 'integer', minimum: 0 } },
      ['kind', 'draftId', 'vertex'],
    ),
    S.object(
      {
        kind: { type: 'string', enum: ['stair'] },
        stairId: S.id,
        zone: { type: 'integer', minimum: 0, description: 'zóna podesty ve stopě (stair.get › zones)' },
        rough: { type: 'boolean', description: 'hrubá úroveň (bez pochozí vrstvy); výchozí čistá' },
      },
      ['kind', 'stairId', 'zone'],
    ),
    S.object(
      {
        kind: { type: 'string', enum: ['board'] },
        cabinetId: S.id,
        boardId: S.id,
        edge: S.enumOf(
          ['top', 'bottom', 'axis', 'point'],
          'horní / spodní hrana dílce, axis = osa (střednice), point = vrchol obrysu (vertex)',
        ),
        vertex: { type: 'integer', minimum: 0, description: 'edge point: pořadí vrcholu obrysu dílce' },
      },
      ['kind', 'cabinetId', 'boardId', 'edge'],
    ),
    S.object(
      {
        kind: { type: 'string', enum: ['ceiling'] },
        ceilingId: S.id,
        level: {
          ...S.id,
          description: 'floor = podlaha, structure = strop, base = základní úroveň, jinak id úrovně',
        },
      },
      ['kind', 'ceilingId', 'level'],
    ),
    S.object(
      {
        kind: { type: 'string', enum: ['ceilingDetail'] },
        sectionId: S.id,
        at: S.enumOf(['low', 'lip', 'high'], 'spodní líc, horní hrana lemu, vyšší strana kaslíku'),
      },
      ['kind', 'sectionId', 'at'],
    ),
  ],
  description:
    'na co kóta ukazuje: { kind: "storey", storeyId } = úroveň podlaží, { kind: "edge", elementId, edge: ' +
    '"top" | "bottom" } = horní / spodní hrana stěny nebo desky, u střechy hřeben / nejnižší hrana okapu, u kaslíku ' +
    'na trám dno (bottom; dotaz levelDim.targets), { kind: ' +
    '"terrain", z } = terén zadaný číslem (mm k ±0,000; plný trojúhelník), { kind: "opening", openingId, ' +
    'edge: "sill" | "head" } = parapet / nadpraží okna či dveří (praporek se hýbe s otvorem), { kind: ' +
    '"draft", draftId, vertex } = bod 2D kresby řezu (úchyt podle draft.list; jen v řezu), { kind: "stair", ' +
    'stairId, zone, rough } = podesta schodiště (čistá, rough = hrubá; jde se schodištěm), { kind: "board", ' +
    'cabinetId, boardId, edge: "top" | "bottom" | "axis" } = hrana nebo osa dílce skříně (jde se skříní; cíle levelDim.targets), ' +
    '{ kind: "ceiling", ceilingId, level } = výška podhledu, { kind: "ceilingDetail", sectionId, at } = výška v detailu kaslíku',
};

/** Odkaz výškové kóty v řezu: navíc hranice vrstev skladby desky a střechy (detail). */
const LEVEL_REF: JsonSchema = {
  oneOf: [
    ...((REF as { oneOf: JsonSchema[] }).oneOf ?? []),
    S.object(
      {
        kind: { type: 'string', enum: ['layer'] },
        elementId: S.id,
        boundary: { type: 'integer', minimum: 0, description: 'hranice vrstev shora (0 = horní líc)' },
      },
      ['kind', 'elementId', 'boundary'],
    ),
    S.object({ kind: { type: 'string', enum: ['ground'] } }, ['kind']),
    S.object(
      {
        kind: { type: 'string', enum: ['terrainMark'] },
        planLevelDimId: S.id,
        which: S.enumOf(['rt', 'ut'], 'rostlý / upravený terén'),
      },
      ['kind', 'planLevelDimId', 'which'],
    ),
  ],
  description:
    `${REF.description ?? ''}, { kind: "layer", elementId, boundary } = hranice vrstev skladby desky nebo ` +
    'střechy počítaná shora (0 = horní líc, počet vrstev = spodní líc; u střechy výška v místě kóty; u střechy za řezem jen líce: okap viděný zepředu nebo hrana štítu), ' +
    '{ kind: "ground" } = čára rostlého terénu v místě kóty (text „RT=-0,150“, jde za terénem), ' +
    '{ kind: "terrainMark", planLevelDimId, which: "rt" | "ut" } = kóta terénu z půdorysu (kroužek RT / UT ' +
    'u nároží, planLevelDim.list); praporek stojí u rohu (at = posun od něj), hodnota jde za kótou v půdorysu',
};

export const levelDimOf = (m: Model, id: Id): LevelDimension =>
  m.levelDims[id] ?? fail('not-found', `Výšková kóta ${id} neexistuje`);

/** Výšková kóta v řezu nebo v půdorysu, kóta a popis skladby v řezu (mazání bere všechny). */
export const anyLevelDimOf = (m: Model, id: Id): unknown =>
  m.levelDims[id] ??
  m.planLevelDims[id] ??
  m.sectionDims[id] ??
  m.compositionTags[id] ??
  fail('not-found', `Výšková kóta ${id} neexistuje`);
const put = (m: Model, d: LevelDimension): Model => ({ ...m, levelDims: { ...m.levelDims, [d.id]: d } });

function check(m: Model, d: LevelDimension): LevelDimension {
  const s = sectionOf(m, d.sectionId);
  const draft = d.ref.kind === 'draft' ? m.drafts?.[d.ref.draftId]?.owner : undefined;
  if (draft && !(draft.kind === 'section' && draft.sectionId === s.id))
    fail('invalid', 'Bod 2D kresby patří jinému výkresu než kóta');
  if (s.piece?.plane !== undefined)
    fail('invalid', 'V pohledu na kus shora výšky nejsou – použij délkovou kótu');
  const u = levelDimX(m, s, d);
  if (u === null || levelZ(m, d.ref, { s, u }) === null)
    fail('not-found', 'Kótovaná úroveň ani prvek neexistuje');
  if (m.display.layers[d.annotationLayerId]?.kind !== 'annotation')
    fail('not-found', 'Vrstva výškové kóty musí být skupina anotací');
  return d;
}

function unlocked(m: Model, id: Id): LevelDimension {
  const d = levelDimOf(m, id);
  if (d.locked) fail('lock-violation', 'Výšková kóta je zamčená');
  return d;
}

type Arrow = { rise?: number; side?: LevelArmSide };
type Fields = Arrow & { below?: boolean; absolute?: boolean; annotationLayerId?: Id; marker?: LevelMarker };
const ARROW: Record<string, JsonSchema> = {
  rise: {
    type: 'number',
    minimum: 0,
    description: 'šipka: lom odkazové čáry nad hrotem (u below pod ním), mm na papíře; výchozí 4',
  },
  side: S.enumOf(['left', 'right'], 'šipka: strana vodorovného ramene s hodnotou (výchozí vpravo)'),
};
const FIELDS: Record<string, JsonSchema> = {
  marker: S.enumOf(
    [...LEVEL_MARKERS],
    'tvar značky: flag = praporek (ČSN 01 3420, výchozí), arrow = otevřená šipka se svislou odkazovou ' +
      'čarou a ramenem s hodnotou (detaily skladeb)',
  ),
  ...ARROW,
  below: { type: 'boolean', description: 'značka pod hranou (kóta spodní hrany)' },
  absolute: { type: 'boolean', description: 'absolutní kóta v m n. m. Bpv (plný trojúhelník)' },
  annotationLayerId: S.id,
};

export const levelDimCreate = defineCommand<Fields & { sectionId: Id; ref: LevelRef; at: number }>({
  name: 'levelDim.create',
  label: 'Výšková kóta',
  description:
    'Vloží výškovou kótu do řezu nebo pohledu (sectionId): ref = úroveň podlaží, hrana prvku nebo hranice ' +
    'vrstev skladby (kind layer), at = poloha po výkrese řezu (mm od levého okraje, jako u v dotazu ' +
    'section.elements), marker = praporek (flag) nebo šipka s odkazovou čarou (arrow, detaily; rise, side), ' +
    'below = značka pod hranou, absolute = nadmořská výška Bpv. Hodnota se počítá z modelu (ČSN 01 3420).',
  group: 'Řezy a pohledy',
  icon: 'level-dim',
  params: S.object({ sectionId: S.id, ref: LEVEL_REF, at: S.number('mm po výkrese řezu'), ...FIELDS }, [
    'sectionId',
    'ref',
    'at',
  ]),
  run(model, p, ctx) {
    const d = check(model, {
      id: ctx.newId(),
      sectionId: p.sectionId,
      ref: p.ref,
      at: storedAt(model, sectionOf(model, p.sectionId), p.ref, p.at),
      below: p.below ?? false,
      absolute: p.absolute ?? false,
      // Jako délková kóta v řezu: skupina Řezy a pohledy (rozhodnutí uživatele 2026-11-28).
      annotationLayerId: sectionAnnotationLayer(model, model.sections[p.sectionId], p.annotationLayerId),
      locked: false,
      ...(p.marker === 'arrow' ? { marker: p.marker, ...arrowFields(p) } : {}),
    });
    return { model: put(model, d), created: [d.id] };
  },
});

export const levelDimMove = defineCommand<Arrow & { levelDimId: Id; at?: number; below?: boolean }>({
  name: 'levelDim.move',
  label: 'Posunout výškovou kótu',
  description:
    'Posune výškovou kótu: at = poloha po výkrese (mm), below = nad / pod hranou; u šipky tažení ramene ' +
    's textem = rise (lom, mm papíru) a side (strana ramene), hrot zůstane. Zamčenou ne.',
  group: 'Řezy a pohledy',
  params: S.object(
    { levelDimId: S.id, at: S.number('mm po výkrese řezu'), below: FIELDS['below'] ?? {}, ...ARROW },
    ['levelDimId'],
  ),
  run(model, p) {
    const d = unlocked(model, p.levelDimId);
    const at = p.at === undefined ? d.at : storedAt(model, sectionOf(model, d.sectionId), d.ref, p.at);
    const arrow = d.marker === 'arrow' ? arrowFields({ ...d, ...p }) : {};
    return { model: put(model, check(model, { ...d, at, below: p.below ?? d.below, ...arrow })) };
  },
});

/** Pole šipky s výchozími hodnotami (lom 4 mm papíru, rameno vpravo). */
const arrowFields = (p: Arrow) => ({ rise: p.rise ?? ARROW_RISE, side: p.side ?? ('right' as const) });

export const levelDimUpdate = defineCommand<Fields & { levelDimId: Id; ref?: LevelRef; locked?: boolean }>({
  name: 'levelDim.update',
  label: 'Upravit výškovou kótu',
  description:
    'Změní výškovou kótu: ref (jiná hrana / úroveň), marker (praporek / šipka), rise a side (šipka), below, ' +
    'absolute, vrstvu, locked (zámek). Zamčenou jde jen odemknout.',
  group: 'Řezy a pohledy',
  params: S.object({ levelDimId: S.id, ref: LEVEL_REF, ...FIELDS, locked: { type: 'boolean' } }, [
    'levelDimId',
  ]),
  run(model, p) {
    const d = levelDimOf(model, p.levelDimId);
    const { levelDimId: _id, ...patch } = p;
    const onlyLock = Object.keys(patch).every((k) => k === 'locked');
    if (d.locked && !onlyLock) fail('lock-violation', 'Výšková kóta je zamčená');
    // Poloha se u otvoru a kóty terénu ukládá jako posun od osy: nový odkaz nechá praporek, kde stojí.
    const s = sectionOf(model, d.sectionId);
    const u = p.ref ? levelDimX(model, s, d) : null;
    const at = p.ref && u !== null ? storedAt(model, s, p.ref, u) : d.at;
    const next = { ...d, ...patch, at };
    const arrow = next.marker === 'arrow' ? arrowFields(next) : {};
    return { model: put(model, check(model, { ...next, ...arrow })) };
  },
});

/** Smaže výškové kóty (i zamčené – zámek brání změně, ne smazání). */
export const removeLevelDims = (m: Model, ids: readonly Id[]): Model =>
  ids.length
    ? {
        ...m,
        levelDims: omitIds(m.levelDims, ids),
        planLevelDims: omitIds(m.planLevelDims, ids),
        sectionDims: omitIds(m.sectionDims, ids),
        compositionTags: omitIds(m.compositionTags, ids),
      }
    : m;

export const levelDimDelete = defineCommand<{ levelDimIds: Id[] }>({
  name: 'levelDim.delete',
  label: 'Smazat výškovou kótu',
  description:
    'Smaže výškové kóty v řezech i v půdorysu, kóty a popisy skladby v řezu (i zamčené – zámek brání jen posunu a změně).',
  group: 'Řezy a pohledy',
  params: S.object({ levelDimIds: { type: 'array', items: S.id, minItems: 1 } }, ['levelDimIds']),
  run(model, p) {
    p.levelDimIds.forEach((id) => anyLevelDimOf(model, id));
    return { model: removeLevelDims(model, p.levelDimIds) };
  },
});
