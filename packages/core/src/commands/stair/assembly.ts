// Příkazy skladby schodiště (K2, navrh-schodiste-ai-2 část 2.7 a 3, rozhodnutí C6, C7): skladba = seznam dílů
// typu. stairType.setAssembly / setPart mění typ (všechna jeho schodiště); stair.setAssembly / setPart mění
// skladbu jednoho schodiště – když typ sdílí víc schodišť, nejdřív ho zkopíruje (ostatní schodiště se nezmění).
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { nextStairMark, putStairType, stairTypeName, stairTypeUsage } from '../../stair/library.ts';
import { assemblyFromLibrary, STAIR_ASSEMBLY_LIBRARY } from '../../stair/parts/library.ts';
import { syncLegacy } from '../../stair/parts/sync.ts';
import type { StairAssembly } from '../../stair/parts/types.ts';
import type { StairType } from '../../stair/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { applyPartPatch, PART_PATCH, STAIR_PART_FIELDS, type PartPatch } from './assembly-fields.ts';
import { GROUP, stairOf } from './shared.ts';
import { stairTypeOf } from './type.ts';

interface AssemblyParams {
  from?: string;
  parts?: PartPatch[];
}

const FROM = S.enumOf(
  [...STAIR_ASSEMBLY_LIBRARY.map((a) => a.key), 'none'],
  'skladba z knihovny (' +
    STAIR_ASSEMBLY_LIBRARY.map((a) => `${a.key} = ${a.name}`).join(', ') +
    '); none = bez skladby (dosavadní konstrukce typu)',
);

/** Nová skladba typu: z knihovny, pak záplaty dílů; null = zrušit skladbu. */
function nextAssembly(m: Model, t: StairType, p: AssemblyParams): StairAssembly | null {
  if (p.from === 'none') {
    if (p.parts?.length) fail('invalid-params', 'from: none nejde spojit s úpravou dílů');
    return null;
  }
  const lib = p.from ? assemblyFromLibrary(m, p.from) : null;
  if (p.from && !lib) fail('invalid-params', `Skladba ${p.from} v knihovně není`);
  let asm: StairAssembly = lib ?? t.assembly ?? { key: null, name: 'Vlastní skladba', parts: [] };
  for (const patch of p.parts ?? []) asm = { ...asm, parts: applyPartPatch(m, asm.parts, patch) };
  if (!asm.parts.length)
    fail('invalid', 'Skladba musí mít aspoň jeden díl (pro dosavadní konstrukci from: none)');
  return asm;
}

/** Typ se skladbou (pole konstrukce odvozená; automatický název se přepočítá). */
export function withAssembly(t: StairType, asm: StairAssembly | null): StairType {
  const { assembly: _a, ...rest } = t;
  const next: StairType = asm ? syncLegacy(t, asm) : { ...rest, assembly: null };
  const auto = t.name === stairTypeName(t);
  return { ...next, name: auto ? stairTypeName(next) : t.name };
}

/** Typ schodiště k úpravě: sdílený typ se zkopíruje a schodiště se na kopii přepojí. */
function ownType(
  m: Model,
  stairId: Id,
  newId: IdGenerator,
): { model: Model; type: StairType; created: Id[] } {
  const s = stairOf(m, stairId);
  const t = stairTypeOf(m, s.typeId);
  if (stairTypeUsage(m, t.id) <= 1) return { model: m, type: t, created: [] };
  const { source: _s, ...rest } = t;
  const copy: StairType = { ...rest, id: newId(), mark: nextStairMark(m) };
  const model = { ...putStairType(m, copy), stairs: { ...m.stairs, [s.id]: { ...s, typeId: copy.id } } };
  return { model, type: copy, created: [copy.id] };
}

const ASM_PARAMS: Record<string, JsonSchema> = {
  from: FROM,
  parts: { type: 'array', items: PART_PATCH, description: 'úpravy dílů po sobě (po from)' },
};

const PART_PARAMS: Record<string, JsonSchema> = {
  part: { type: 'string', description: 'klíč dílu (body, tread, riser, stringer… – stair.parts)' },
  kind: (PART_PATCH.properties ?? {})['kind'] as JsonSchema,
  delete: { type: 'boolean', description: 'odebrat díl' },
  ...STAIR_PART_FIELDS,
};

const ASM_HELP =
  'Díly: body = těleso pod stupni (ŽB deska; thickness, bottom parallel / stepped / horizontal), stringer = ' +
  'schodnice (position side = boční / under = pod stupni, count, offset od okrajů, width × depth, shape), tread = ' +
  'stupnice (thickness, nosing, sideOffset), riser = podstupnice (thickness). Nosné díly mají foot / head = ' +
  'zakončení dole / nahoře {shape horizontal = na nosnou desku / vertical = do líce / notch = ozub, depth = ' +
  'skladba podlahy, length}. Stupnice a podstupnice na tělese jsou obklad (těleso se o ně zmenší).';

export const stairTypeSetAssembly = defineCommand<AssemblyParams & { typeId: Id }>({
  name: 'stairType.setAssembly',
  label: 'Skladba typu schodiště',
  description: `Nastaví skladbu typu schodiště typeId (všechna jeho schodiště): from = skladba z knihovny, parts = úpravy dílů. ${ASM_HELP}`,
  group: GROUP,
  params: S.object({ typeId: S.id, ...ASM_PARAMS }, ['typeId']),
  run(model, p) {
    const t = stairTypeOf(model, p.typeId);
    return { model: putStairType(model, withAssembly(t, nextAssembly(model, t, p))) };
  },
});

export const stairTypeSetPart = defineCommand<PartPatch & { typeId: Id }>({
  name: 'stairType.setPart',
  label: 'Díl skladby typu schodiště',
  description: `Upraví, přidá (kind) nebo odebere (delete) jeden díl skladby typu typeId. ${ASM_HELP}`,
  group: GROUP,
  params: S.object({ typeId: S.id, ...PART_PARAMS }, ['typeId', 'part']),
  run(model, { typeId, ...patch }) {
    const t = stairTypeOf(model, typeId);
    return { model: putStairType(model, withAssembly(t, nextAssembly(model, t, { parts: [patch] }))) };
  },
});

export const stairSetAssembly = defineCommand<AssemblyParams & { stairId: Id }>({
  name: 'stair.setAssembly',
  label: 'Skladba schodiště',
  description: `Nastaví skladbu schodiště stairId (sdílený typ se nejdřív zkopíruje – jiná schodiště se nezmění): from = skladba z knihovny (stairAssembly.library), parts = úpravy dílů. ${ASM_HELP}`,
  group: GROUP,
  params: S.object({ stairId: S.id, ...ASM_PARAMS }, ['stairId']),
  examples: [
    { stairId: 'STAIR_ID', from: 'zb-deska-obklad' },
    {
      stairId: 'STAIR_ID',
      from: 'stredove-pasy',
      parts: [{ part: 'stringer', offset: 200, head: { shape: 'horizontal', depth: 100, length: 150 } }],
    },
    { stairId: 'STAIR_ID', from: 'zb-deska', parts: [{ part: 'body', thickness: 180, bottom: 'stepped' }] },
  ],
  run(model, { stairId, ...p }, ctx) {
    const own = ownType(model, stairId, ctx.newId);
    const t = withAssembly(own.type, nextAssembly(own.model, own.type, p));
    return { model: putStairType(own.model, t), created: own.created };
  },
});

export const stairSetPart = defineCommand<PartPatch & { stairId: Id }>({
  name: 'stair.setPart',
  label: 'Díl schodiště',
  description: `Upraví, přidá (kind) nebo odebere (delete) jeden díl skladby schodiště stairId (sdílený typ se nejdřív zkopíruje). ${ASM_HELP}`,
  group: GROUP,
  params: S.object({ stairId: S.id, ...PART_PARAMS }, ['stairId', 'part']),
  examples: [
    { stairId: 'STAIR_ID', part: 'tread', thickness: 50, nosing: 30 },
    { stairId: 'STAIR_ID', part: 'riser', kind: 'riser', thickness: 20, flights: [2] },
    { stairId: 'STAIR_ID', part: 'body', foot: { shape: 'notch', depth: 120, length: 200 } },
  ],
  run(model, { stairId, ...patch }, ctx) {
    const own = ownType(model, stairId, ctx.newId);
    const t = withAssembly(own.type, nextAssembly(own.model, own.type, { parts: [patch] }));
    return { model: putStairType(own.model, t), created: own.created };
  },
});

export const STAIR_ASSEMBLY_COMMANDS = [
  stairTypeSetAssembly,
  stairTypeSetPart,
  stairSetAssembly,
  stairSetPart,
] as const;
