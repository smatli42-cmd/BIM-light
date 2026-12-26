// Kolečka nebo nožky pod dno skříně místo soklu (docs/maketa-menu-nabytku.md 3.1, etapa 3): sokl zmizí, korpus se zvedne
// o výšku koleček a horní hrana skříně zůstane, kde byla. Jeden příkaz a jeden krok Zpět.
import { bottomBoard, UNDERSIDE_HEIGHT, undersideOf, type UndersideKind } from '../../board-job/underside.ts';
import { UNDER_INSET } from '../../cabinet/fittings.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import { onSharedPlinth } from '../../furniture-assembly/plinth-legs.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { cabinetSetCorpus, cabinetUpdate } from './edit.ts';
import { cabinetAddFitting, cabinetRemoveFitting } from './fittings.ts';
import { cabinetOf, corpusOf, GROUP, putCabinet } from './shared.ts';
import { keepInPlace } from './underside-keep.ts';

const KINDS = ['caster', 'foot', 'none'] as const;
interface UndersideIn {
  cabinetId: Id;
  kind: (typeof KINDS)[number];
  height?: number;
  count?: number;
  front?: number;
  rear?: number;
  side?: number;
}

const INSET = (from: string) =>
  S.number(`osa kolečka nebo nožky od ${from} dna (mm), výchozí ${UNDER_INSET}`, {
    minimum: 10,
    maximum: 600,
  });

/** Odstupy od hran dna: zadané, jinak dosavadní. */
function withInset(before: Cabinet, model: Model, p: UndersideIn): Model {
  const c = cabinetOf(model, p.cabinetId);
  const was = undersideOf(before);
  const at = { front: p.front ?? was?.front, rear: p.rear ?? was?.rear, side: p.side ?? was?.side };
  const now = undersideOf(c);
  if (!now || (at.front ?? at.rear ?? at.side) === undefined) return model;
  const inset = { left: at.side, right: at.side, bottom: at.front, top: at.rear };
  const own = Object.fromEntries(
    Object.entries(inset).flatMap(([k, v]) =>
      v === undefined || v === UNDER_INSET ? [] : [[k, Math.round(v)]],
    ),
  );
  const fittings = c.fittings?.map((f) => (f.id === now.fittingId ? { ...f, inset: own } : f));
  return Object.keys(own).length && fittings ? putCabinet(model, { ...c, fittings }) : model;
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

export const cabinetSetUnderside = defineCommand<UndersideIn>({
  name: 'cabinet.setUnderside',
  label: 'Kolečka a nožky pod dno',
  description:
    'Postaví skříň cabinetId místo soklu na kolečka (kind caster) nebo viditelné nožky (foot) pod dnem: sokl zmizí, ' +
    'korpus se zvedne o height, celková výška i ruční díly, výřezy a háčky zůstanou na místě. count = 4 v rozích nebo 6. Opakovaně jen změní druh, výšku ' +
    'a počet; none je odebere a skříň postaví na zem. Sokl vrátí cabinet.setCorpus › plinth. Na jinou desku než dno ' +
    'je cabinet.addFitting › caster / foot.',
  group: GROUP,
  examples: [{ cabinetId: '<id skříně>', kind: 'caster', height: 75 }],
  params: S.object(
    {
      cabinetId: S.id,
      kind: S.enumOf(KINDS, 'caster = kolečka, foot = nožky, none = bez nich'),
      height: S.number('výška pod dnem (mm), výchozí kolečko 75, nožka 100', { minimum: 10, maximum: 500 }),
      count: S.number('počet: 4 v rozích, 6 i uprostřed', { minimum: 1, maximum: 6 }),
      front: INSET('předku'),
      rear: INSET('zad'),
      side: INSET('boku (vlevo i vpravo)'),
    },
    ['cabinetId', 'kind'],
  ),
  run(model, p, ctx) {
    const was = undersideOf(corpusOf(model, p.cabinetId));
    const { cabinetId } = p;
    if (p.kind === 'none' && !was) return { model };
    if (p.kind !== 'none' && onSharedPlinth(model, cabinetId))
      fail(
        'invalid',
        'Skříň stojí na společném soklu sestavy. Nejdřív ho v editoru sestavy smaž nebo zkrať.',
      );
    const kind = p.kind as UndersideKind;
    const same = was?.kind === kind ? was : null;
    const height = p.kind === 'none' ? 0 : (p.height ?? same?.height ?? UNDERSIDE_HEIGHT[kind]);
    let m = lifted(model, cabinetId, height, ctx);
    if (was) m = cabinetRemoveFitting.run(m, { cabinetId, fittingIds: [was.fittingId] }, ctx).model;
    if (p.kind === 'none') return { model: m };
    const host = bottomBoard(cabinetOf(m, cabinetId))?.id ?? fail('invalid', 'Skříň nemá dno');
    const count = p.count ?? was?.count ?? 4;
    const r = cabinetAddFitting.run(m, { cabinetId, kind, host, height, count }, ctx);
    return { ...r, model: withInset(cabinetOf(model, cabinetId), r.model, p) };
  },
});
