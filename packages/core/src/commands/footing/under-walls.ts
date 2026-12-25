// Příkaz Založit pod stěnami (návrh 3.2): základy pod vybranými nebo všemi nosnými stěnami a k nim základová deska
// jedním krokem. Stejný výsledek dá okno v programu i věta pro AI.
import { BASE_SLAB, hasBaseSlab, outerWallIds } from '../../footing/base-slab.ts';
import { footingCandidate, footingCandidates } from '../../footing/candidates.ts';
import { foundation, isBuried } from '../../footing/foundation.ts';
import { round2, totalQuantities } from '../../footing/quantities.ts';
import { footingUnder } from '../../footing/resolve.ts';
import type { FootingTop } from '../../footing/types.ts';
import type { Id } from '../../ids/index.ts';
import { IFC_CLASS } from '../../model/categories.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { slabTypeFromLibrary } from '../../slab/library.ts';
import { defaultTopOffset, type Slab } from '../../slab/types.ts';
import type { Wall } from '../../wall/types.ts';
import { storeyOf, wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { slabOnWalls } from '../slab/on-walls.ts';
import { CommandFailure, defineCommand, fail, type CommandContext } from '../types.ts';
import { ensureMaterial } from '../wall-type/load.ts';
import {
  BOTTOM_SCHEMA,
  checkDepth,
  ensureFootingType,
  footingUnderWall,
  GROUP,
  heightNotes,
  PLACE_SCHEMA,
  placedFootings,
  putFootings,
  TOP_SCHEMA,
  TYPE_SCHEMA,
  withFoundationView,
  type NewFootingPlace,
} from './shared.ts';

interface Params extends NewFootingPlace {
  storeyId?: Id;
  walls?: { wallId: Id; typeId?: string }[];
  typeId?: string;
  top?: Partial<FootingTop>;
  bottom?: number;
  slab?: boolean;
}

/** Deska ZD1 po obvodu; když se obvod nedá uzavřít, základy vzniknou bez ní a příkaz to řekne. */
function withBaseSlab(m: Model, storeyId: Id, ctx: CommandContext): { model: Model; id?: Id; note?: string } {
  let model = m;
  let type = Object.values(m.slabTypes).find((t) => t.source?.itemId === BASE_SLAB.key);
  if (!type) {
    for (const l of BASE_SLAB.layers) model = ensureMaterial(model, l.material, ctx.newId).model;
    const made = slabTypeFromLibrary(BASE_SLAB, Object.values(model.materials), {
      type: ctx.newId(),
      composition: ctx.newId(),
    });
    type = made.type;
    model = {
      ...model,
      slabTypes: { ...model.slabTypes, [type.id]: type },
      compositions: { ...model.compositions, [made.composition.id]: made.composition },
    };
  }
  const base = {
    id: ctx.newId(),
    ifcClass: IFC_CLASS.slab,
    category: 'slab',
    discipline: 'ASR',
    status: 'new',
    variant: ctx.variant,
    storeyId,
    typeId: type.id,
    slabFunction: 'base',
    outline: [],
    topOffset: defaultTopOffset('base'),
  } as unknown as Slab;
  try {
    const slab = slabOnWalls(model, base, outerWallIds(m, storeyId), { reference: 'outerCore' });
    return { model: putElements(model, [slab]), id: slab.id };
  } catch (e) {
    if (!(e instanceof CommandFailure)) throw e;
    return { model: m, note: 'Obvodové stěny netvoří uzavřený obrys, základová deska nevznikla.' };
  }
}

/** Stěny příkazu: vybrané, nebo všechny nosné bez základu. */
function chosenWalls(m: Model, p: Params): { wall: Wall; typeId?: string }[] {
  const seen = new Set<Id>();
  if (p.walls)
    return p.walls.map((x) => {
      const wall = wallOf(m, x.wallId);
      if (seen.has(wall.id)) fail('invalid', `Stěna ${wall.id} je v seznamu dvakrát`);
      seen.add(wall.id);
      if (footingUnder(m, wall.id)) fail('invalid', `Stěna ${wall.id} už základ má`);
      return { wall, ...(x.typeId && { typeId: x.typeId }) };
    });
  const list = footingCandidates(m, p.storeyId)?.bearing ?? [];
  return list.map((c) => ({ wall: wallOf(m, c.wallId) }));
}

/** Které stěny pas nedostaly a proč (pas by neměl vlastní tvar). */
function buriedNote(m: Model, ids: ReadonlySet<Id>): string {
  const names = [...ids].map((id) => {
    const c = footingCandidate(m, wallOf(m, id));
    return `„${c.place} ${c.thickness}“`;
  });
  const who =
    names.length > 1 ? `Stěny ${names.join(', ')} pas nedostaly` : `Stěna ${names[0]} pas nedostala`;
  return `${who}: celý by ležel v jiném základu. Zkontroluj, jestli stěny neleží přes sebe.`;
}

/** Model s pasy pod těmito stěnami, základovou deskou a půdorysem základů. */
function founded(model: Model, walls: ReturnType<typeof chosenWalls>, p: Params, ctx: CommandContext) {
  const storeyId = walls[0]?.wall.storeyId ?? '';
  let m = model;
  const made: Id[] = [];
  for (const w of walls) {
    const t = ensureFootingType(m, w.typeId ?? p.typeId, ctx.newId);
    if (t.type.shape !== 'strip') fail('invalid', 'Pod stěnu patří typ pasu, ne patky');
    const n = { wall: w.wall, type: t.type, top: p.top, bottom: p.bottom };
    const { footing, relation } = footingUnderWall(n, ctx.newId, ctx.variant);
    m = putFootings(t.model, [footing]);
    m = { ...m, relations: { ...m.relations, [relation.id]: relation } };
    made.push(footing.id);
  }
  const base = p.slab !== false && !hasBaseSlab(m, storeyId) ? withBaseSlab(m, storeyId, ctx) : null;
  m = placedFootings(base?.model ?? m, made, p);
  m = withFoundationView(m, storeyId, ctx.newId);
  checkDepth(m, made);
  return { model: m, made, base, own: foundation(m).filter((s) => made.includes(s.footing.id)) };
}

export const createUnderWalls = defineCommand<Params>({
  name: 'foundation.createUnderWalls',
  label: 'Založit pod stěnami',
  description:
    'Založí dům na pasech: pod každou nosnou stěnou bez základu na podlaží storeyId (chybí = nejnižší s nosnými ' +
    'stěnami) vznikne pas typu typeId, pas jde za stěnou a v rozích a T se pasy spojí samy. walls = jen tyto stěny ' +
    '(i příčky), každá může mít vlastní typeId. bottom = základová spára od podlahy podlaží (výchozí −1300), top = horní ' +
    'líc (výchozí spodek nosné vrstvy desky), axis / offset / extension = osa a přesah volných konců. slab: true (výchozí) přidá základovou desku ZD1 (železobeton 150, ' +
    'štěrk 150), když pod podlažím nosná deska není. S prvním základem vznikne půdorys základů. Stěna, jejíž pas by celý ležel ' +
    'v jiném základu, se přeskočí (skippedWallIds). Vrací počet pasů, beton m³ a bednění m².',
  group: GROUP,
  examples: [
    { typeId: 'strip-600-blocks', bottom: -1300 },
    { walls: [{ wallId: 'WALL_ID' }], slab: false },
  ],
  params: S.object(
    {
      storeyId: S.id,
      walls: {
        type: 'array',
        minItems: 1,
        items: S.object({ wallId: S.id, typeId: TYPE_SCHEMA }, ['wallId']),
        description: 'jen tyto stěny (chybí = všechny nosné bez základu)',
      },
      typeId: TYPE_SCHEMA,
      top: TOP_SCHEMA,
      bottom: BOTTOM_SCHEMA,
      ...PLACE_SCHEMA,
      slab: { type: 'boolean', description: 'založit i základovou desku, když chybí (výchozí ano)' },
    },
    [],
  ),
  run(model, p, ctx) {
    if (p.storeyId) storeyOf(model, p.storeyId);
    const walls = chosenWalls(model, p);
    if (!walls.length) fail('invalid', 'Žádná nosná stěna bez základu – všechny už základ mají');
    let r = founded(model, walls, p, ctx);
    const buried = new Set<Id>();
    // Vynechaný pas změní napojení sousedů, proto se zbylé stěny založí znovu, dokud nemají tvar všechny.
    for (let lost = r.own.filter(isBuried); lost.length; lost = r.own.filter(isBuried)) {
      for (const s of lost) if (s.wall) buried.add(s.wall.id);
      const rest = walls.filter((w) => !buried.has(w.wall.id));
      if (!rest.length) fail('invalid', buriedNote(model, buried));
      r = founded(model, rest, p, ctx);
    }
    const { model: m, made, own, base } = r;
    const q = totalQuantities(own);
    return {
      model: m,
      created: [...made, ...(base?.id ? [base.id] : [])],
      notes: [
        ...(buried.size ? [buriedNote(model, buried)] : []),
        ...heightNotes(own),
        ...(base?.note ? [base.note] : []),
      ],
      output: {
        footings: made.length,
        concrete: round2(q.concrete),
        formwork: round2(q.formwork),
        slabId: base?.id ?? null,
        skippedWallIds: [...buried],
      },
    };
  },
});
