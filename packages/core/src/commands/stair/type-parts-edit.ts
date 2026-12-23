// Příkazy dílů typu schodiště pro Editor typů (docs/maketa-editor-typu-ostatni.md 2.6): nosná konstrukce jedním
// klikem, rozložení typu bez skladby na díly, pořadí a kopie dílu. Rozměry dílů mění stairType.setPart.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putStairType, stairTypeName } from '../../stair/library.ts';
import { freePartId, partsOfType, partsWithStructure } from '../../stair/parts/from-type.ts';
import {
  STAIR_PART_KINDS,
  STAIR_PART_KIND_NAMES,
  type StairAssembly,
  type StairPart,
  type StairPartKind,
  type StairStringerPart,
} from '../../stair/parts/types.ts';
import {
  STAIR_STRUCTURE_NAMES,
  STAIR_STRUCTURES,
  type StairStructure,
  type StairType,
} from '../../stair/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { applyPartPatch } from './assembly-fields.ts';
import { withAssembly } from './assembly.ts';
import { GROUP } from './shared.ts';
import { stairTypeOf } from './type.ts';

const put = (m: Model, t: StairType, asm: StairAssembly) => ({
  model: putStairType(m, withAssembly(t, asm)),
});

/** Skladba typu, jinak chyba s návodem. */
function assemblyOf(t: StairType): StairAssembly {
  if (!t.assembly?.parts.length)
    fail('invalid', `Typ „${t.name}“ nemá skladbu – nejdřív ho rozlož na díly (stairType.splitParts)`);
  return t.assembly as StairAssembly;
}

function indexOf(asm: StairAssembly, part: string): number {
  const i = asm.parts.findIndex((p) => p.id === part);
  if (i < 0) fail('not-found', `Díl ${part} ve skladbě není`);
  return i;
}

const PART = { type: 'string' as const, description: 'klíč dílu ve skladbě' };

export const stairTypeSetStructure = defineCommand<{ typeId: Id; structure: StairStructure }>({
  name: 'stairType.setStructure',
  label: 'Nosná konstrukce typu schodiště',
  description:
    'Změní nosnou konstrukci typu schodiště: slab = deska, carriage = schodnice pod stupni, stringers = schodnice ' +
    'po stranách, cantilever = stupně ze zdi. U typu se skladbou vymění jen nosné díly, stupnice a podstupnice ' +
    'zůstanou; u typu bez skladby změní pole structure.',
  group: GROUP,
  params: S.object({ typeId: S.id, structure: S.enumOf(STAIR_STRUCTURES, 'nosná konstrukce') }, [
    'typeId',
    'structure',
  ]),
  run(model, { typeId, structure }) {
    const t = stairTypeOf(model, typeId);
    if (!t.assembly?.parts.length) {
      const out = { ...t, structure };
      const name = t.name === stairTypeName(t) ? stairTypeName(out) : t.name;
      return { model: putStairType(model, { ...out, name }) };
    }
    const parts = partsWithStructure(model, t.assembly.parts, structure);
    return put(model, t, { key: null, name: STAIR_STRUCTURE_NAMES[structure], parts });
  },
});

export const stairTypeSplitParts = defineCommand<{ typeId: Id; add?: StairPartKind }>({
  name: 'stairType.splitParts',
  label: 'Rozložit typ schodiště na díly',
  description:
    'Typ bez skladby převede na skladbu dílů se stejnými rozměry a materiály (těleso, nebo schodnice, stupnice ' +
    'a podstupnice); každý díl pak jde upravit zvlášť (stairType.setPart). add = druh dílu, který se rovnou přidá.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      add: S.enumOf(
        STAIR_PART_KINDS,
        STAIR_PART_KINDS.map((k) => `${k} = ${STAIR_PART_KIND_NAMES[k]}`).join(', '),
      ),
    },
    ['typeId'],
  ),
  run(model, { typeId, add }) {
    const t = stairTypeOf(model, typeId);
    if (t.assembly?.parts.length) fail('invalid', `Typ „${t.name}“ už skladbu má`);
    const own = partsOfType(t).map((p) => ({ ...p, materialId: p.materialId ?? t.materialId }));
    const parts = add ? applyPartPatch(model, own, { part: freePartId(own, add), kind: add }) : own;
    return put(model, t, { key: null, name: STAIR_STRUCTURE_NAMES[t.structure], parts });
  },
});

export const stairTypeMovePart = defineCommand<{ typeId: Id; part: string; index: number }>({
  name: 'stairType.movePart',
  label: 'Posunout díl schodiště',
  description:
    'Přesune díl part ve skladbě typu na pořadí index (od 0). Pořadí platí ve výpisu dílů; první nosný díl dává ' +
    'typu materiál konstrukce.',
  group: GROUP,
  params: S.object(
    { typeId: S.id, part: PART, index: { type: 'integer', minimum: 0, description: 'nové pořadí' } },
    ['typeId', 'part', 'index'],
  ),
  run(model, p) {
    const t = stairTypeOf(model, p.typeId);
    const asm = assemblyOf(t);
    const from = indexOf(asm, p.part);
    if (p.index >= asm.parts.length) fail('invalid-params', `Skladba má jen ${asm.parts.length} dílů`);
    const parts = [...asm.parts];
    parts.splice(p.index, 0, ...parts.splice(from, 1));
    return put(model, t, { ...asm, parts });
  },
});

/** Mezera mezi schodnicí a její kopií (mm). */
const COPY_GAP = 50;

/** Schodnice s kopií: boční po obou stranách se rozdělí na levou a pravou, jinak se kopie odsadí dovnitř. */
function stringerPair(p: StairStringerPart, id: string): StairPart[] {
  if (p.position === 'side' && p.sides === 'both')
    return [
      { ...p, sides: 'left' },
      { ...p, id, sides: 'right' },
    ];
  return [p, { ...p, id, name: `${p.name} – kopie`, offset: p.offset + p.width + COPY_GAP }];
}

export const stairTypeCopyPart = defineCommand<{ typeId: Id; part: string }>({
  name: 'stairType.copyPart',
  label: 'Kopie dílu schodiště',
  description:
    'Zkopíruje schodnici part ve skladbě typu hned za ni: boční po obou stranách se rozdělí na levou a pravou ' +
    '(každá jde upravit zvlášť), jiná dostane kopii odsazenou dovnitř. Těleso, stupnice, podstupnice a prut smí ' +
    'být na rameni jen jednou, jejich kopie se odmítne.',
  group: GROUP,
  params: S.object({ typeId: S.id, part: PART }, ['typeId', 'part']),
  run(model, p) {
    const t = stairTypeOf(model, p.typeId);
    const asm = assemblyOf(t);
    const i = indexOf(asm, p.part);
    const src = asm.parts[i] as StairPart;
    if (src.kind !== 'stringer')
      fail('invalid', `${STAIR_PART_KIND_NAMES[src.kind]} smí být na rameni jen jednou`);
    const pair = stringerPair(src as StairStringerPart, freePartId(asm.parts, 'stringer'));
    return put(model, t, { ...asm, parts: [...asm.parts.slice(0, i), ...pair, ...asm.parts.slice(i + 1)] });
  },
});

export const STAIR_TYPE_PARTS_COMMANDS = [
  stairTypeSetStructure,
  stairTypeSplitParts,
  stairTypeMovePart,
  stairTypeCopyPart,
] as const;
