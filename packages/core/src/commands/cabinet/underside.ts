// Kolečka nebo nožky pod dno skříně místo soklu (docs/maketa-menu-nabytku.md 3.1, etapa 3): sokl zmizí, korpus se zvedne
// o výšku koleček a horní hrana skříně zůstane, kde byla. Jeden příkaz a jeden krok Zpět.
import { bottomBoard, UNDERSIDE_HEIGHT, undersideOf, type UndersideKind } from '../../board-job/underside.ts';
import { FEET_OFFSET, feetHeight } from '../../cabinet/custom-feet.ts';
import { nextFittingId, UNDER_INSET, type CabinetFitting } from '../../cabinet/fittings.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import { onSharedPlinth } from '../../furniture-assembly/plinth-legs.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { partSchema, partTypeFor, type PartParam } from './part-type.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { cabinetSetCorpus, cabinetUpdate } from './edit.ts';
import { checkPart } from './fitting-part.ts';
import { cabinetRemoveFitting } from './fittings.ts';
import { cabinetOf, corpusOf, GROUP, putCabinet } from './shared.ts';
import { keepInPlace } from './underside-keep.ts';

const KINDS = ['caster', 'foot', 'base', 'none'] as const;
export interface UndersideFields {
  kind: (typeof KINDS)[number];
  height?: number;
  count?: number;
  front?: number;
  rear?: number;
  side?: number;
  part?: PartParam | null;
}

const INSET = (from: string) =>
  S.number(
    `od ${from} dna (mm): osa kolečka nebo nožky (výchozí ${UNDER_INSET}), u tvaru z AI jeho kraj (výchozí ${FEET_OFFSET})`,
    { minimum: 0, maximum: 1000 },
  );

export const UNDERSIDE_SCHEMA: Record<string, JsonSchema> = {
  kind: S.enumOf(
    KINDS,
    'caster = kolečka, foot = nožky nebo nohy z AI (part), base = podnož z AI, none = bez nich',
  ),
  height: S.number('výška pod dnem (mm), výchozí kolečko 75, ostatní 100; pevná výška šablony má přednost', {
    minimum: 10,
    maximum: 1000,
  }),
  count: S.number('počet: 4 v rozích, 6 i uprostřed; podnož 1 uprostřed, 2 na koncích', {
    minimum: 1,
    maximum: 6,
  }),
  front: INSET('předku'),
  rear: INSET('zad'),
  side: INSET('boku (vlevo i vpravo)'),
  part: {
    oneOf: [
      partSchema(
        'tvar z AI: noha ze šablony s uložením leg (kind foot), podnož s uložením tableBase (kind base): { typeId } ' +
          'nebo { template, params }; seznam cabinet.partTemplates; null = zpět na nožku',
      ),
      { type: 'null' },
    ],
  },
};

type Was = ReturnType<typeof undersideOf>;

/** Odstupy od hran dna: zadané, jinak dosavadní; výchozí se neukládají. */
function insetOf(p: UndersideFields, was: Was, custom: boolean): CabinetFitting['inset'] {
  const usual = custom ? FEET_OFFSET : UNDER_INSET;
  const at = { front: p.front ?? was?.front, rear: p.rear ?? was?.rear, side: p.side ?? was?.side };
  const near = Object.entries(at).find(([, v]) => !custom && v !== undefined && v < 10);
  if (near) fail('invalid-params', `${near[0]}: osa kolečka nebo nožky je nejblíž 10 mm od hrany dna`);
  const own = Object.fromEntries(
    Object.entries({ left: at.side, right: at.side, bottom: at.front, top: at.rear }).flatMap(([k, v]) =>
      v === undefined || Math.round(v) === usual ? [] : [[k, Math.round(v)]],
    ),
  );
  return Object.keys(own).length ? own : undefined;
}

/** Tvar, výška a počet pod dnem; šablona s pevnou výškou určí výšku sama. */
function wanted(model: Model, p: UndersideFields, was: Was, ctx: CommandContext) {
  const kind = p.kind as UndersideKind;
  const same = was?.kind === kind ? was : null;
  if (p.part && kind === 'caster') fail('invalid-params', 'part: kolečka mají jen hotový tvar');
  const part = p.part === undefined ? (same?.typeId ? { typeId: same.typeId } : null) : p.part;
  if (kind === 'base' && !part)
    fail('invalid-params', 'part: podnož potřebuje šablonu s uložením tableBase (cabinet.partTemplates)');
  const got = part && partTypeFor(model, ctx, kind === 'base' ? 'tableBase' : 'leg', part, 'part');
  const asked = p.height ?? same?.height ?? UNDERSIDE_HEIGHT[kind];
  const height = got && kind !== 'caster' ? feetHeight(got.model, got.typeId, kind, asked) : asked;
  const usual = kind === 'base' ? 1 : was && was.kind !== 'base' ? was.count : 4;
  const count = p.count ?? same?.count ?? usual;
  if (kind === 'base' ? ![1, 2].includes(count) : got && ![4, 6].includes(count))
    fail(
      'invalid-params',
      `count: ${kind === 'base' ? 'podnože jdou pod dno 1 nebo 2' : 'nohy z AI jsou 4 nebo 6'}`,
    );
  const typeId = got?.typeId;
  const inset = insetOf(p, was && !was.typeId === !typeId ? was : null, !!typeId);
  return {
    model: got?.model ?? model,
    fitting: { kind, height, count, ...(typeId && { typeId }), ...(inset && { inset }) },
  };
}

/** Korpus bez soklu zvednutý o `lift`; horní hrana skříně stojí. */
function lifted(model: Model, id: Id, lift: number, ctx: CommandContext): Model {
  const c = cabinetOf(model, id);
  const own = undersideOf(c)?.height ?? 0;
  const elevation = Math.max(0, c.elevation - own) + lift;
  const height = c.elevation + (c.corpus?.height ?? 0) - elevation;
  if (height < 100) fail('invalid', 'Na korpus by nezbyla výška – zadej nižší kolečka nebo nožky');
  const m = cabinetSetCorpus.run(model, { cabinetId: id, height, plinth: 0, plinthStyle: 'recessed' }, ctx);
  return keepInPlace(c, cabinetUpdate.run(m.model, { cabinetId: id, elevation }, ctx).model, id);
}

export const cabinetSetUnderside = defineCommand<UndersideFields & { cabinetId: Id }>({
  name: 'cabinet.setUnderside',
  label: 'Kolečka, nohy a podnož pod dno',
  description:
    'Postaví skříň cabinetId místo soklu na kolečka (kind caster) nebo viditelné nožky (foot) pod dnem: sokl zmizí, ' +
    'korpus se zvedne o height, celková výška i ruční díly, výřezy a háčky zůstanou na místě. count = 4 v rozích nebo 6. part = nohy z AI (kind foot) nebo ' +
    'podnož z AI (kind base) na skříň i lavici, front, rear a side = odstupy od kraje dna. Opakovaně jen změní druh, výšku ' +
    'a počet; none je odebere a skříň postaví na zem. Sokl vrátí cabinet.setCorpus › plinth. Na jinou desku než dno ' +
    'je cabinet.addFitting › caster / foot.',
  group: GROUP,
  examples: [
    { cabinetId: '<id skříně>', kind: 'caster', height: 75 },
    { cabinetId: '<id lavice>', kind: 'foot', height: 150, part: { template: 'turned-leg' } },
  ],
  params: S.object({ cabinetId: S.id, ...UNDERSIDE_SCHEMA }, ['cabinetId', 'kind']),
  run(model, p, ctx) {
    const was = undersideOf(corpusOf(model, p.cabinetId));
    const { cabinetId } = p;
    if (p.kind === 'none' && !was) return { model };
    if (p.kind !== 'none' && onSharedPlinth(model, cabinetId))
      fail(
        'invalid',
        'Skříň stojí na společném soklu sestavy. Nejdřív ho v editoru sestavy smaž nebo zkrať.',
      );
    const want = p.kind === 'none' ? null : wanted(model, p, was, ctx);
    let m = lifted(want?.model ?? model, cabinetId, want?.fitting.height ?? 0, ctx);
    if (was) m = cabinetRemoveFitting.run(m, { cabinetId, fittingIds: [was.fittingId] }, ctx).model;
    if (!want) return { model: m };
    const host = bottomBoard(cabinetOf(m, cabinetId))?.id ?? fail('invalid', 'Skříň nemá dno');
    const c = cabinetOf(m, cabinetId);
    const fitting: CabinetFitting = { id: nextFittingId(c.fittings), host, ...want.fitting };
    checkPart(m, c, fitting);
    return { model: putCabinet(m, { ...c, fittings: [...(c.fittings ?? []), fitting] }) };
  },
});
