// Příkaz: kopie s polem (Archicad „Násobit“, Revit „Pole“ lineární; S4a – vazby krovu v rozteči). Vybrané
// prvky (stěny, desky, střechy, trámy) se zkopírují N× po vektoru: „rozteč“ = vektor jedné kopie, „rozdělit“
// = vektor k poslední kopii a kopie se rozdělí rovnoměrně. Stěny, desky a střechy jdou jen v půdorysu (z se
// u nich nepoužije), trámy i svisle. Jeden krok Undo; vrací id všech kopií.
import { putElements } from '../../model/update.ts';
import type { Model } from '../../model/types.ts';
import { beamOf, VECTOR3_SCHEMA } from '../beam/shared.ts';
import { movedBeams } from '../beam/edit.ts';
import { roofMove } from '../roof/edit.ts';
import { slabMove } from '../slab/edit.ts';
import { wallCopy } from '../wall/copy.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';

const IDS = { type: 'array', items: S.id } as JsonSchema;
export const MAX_ARRAY_COPIES = 500;

interface Params {
  wallIds?: string[];
  slabIds?: string[];
  roofIds?: string[];
  beamIds?: string[];
  vector: { x: number; y: number; z?: number };
  count: number;
  mode?: 'spacing' | 'distribute';
}

type Vec = { x: number; y: number; z: number };

function steps(p: Params): Vec[] {
  const k = p.mode === 'distribute' ? 1 / p.count : 1;
  const v = { x: p.vector.x * k, y: p.vector.y * k, z: (p.vector.z ?? 0) * k };
  return Array.from({ length: p.count }, (_, i) => ({
    x: v.x * (i + 1),
    y: v.y * (i + 1),
    z: v.z * (i + 1),
  }));
}

function copyPlanElements(model: Model, p: Params, vs: readonly Vec[], ctx: CommandContext) {
  let m = model;
  const created: string[] = [];
  const take = (r: { model: Model; created?: readonly string[] }) => {
    m = r.model;
    created.push(...(r.created ?? []));
  };
  const plan = vs.map((v) => ({ x: v.x, y: v.y }));
  if (p.wallIds?.length) {
    const transforms = plan.map((vector) => ({ kind: 'translate' as const, vector }));
    take(wallCopy.run(m, { wallIds: p.wallIds, transforms }, ctx));
  }
  for (const vector of plan) {
    if (p.slabIds?.length) take(slabMove.run(m, { slabIds: p.slabIds, vector, copy: true }, ctx));
    if (p.roofIds?.length) take(roofMove.run(m, { roofIds: p.roofIds, vector, copy: true }, ctx));
  }
  return { model: m, created };
}

export const selectionCopyArray = defineCommand<Params>({
  name: 'selection.copyArray',
  label: 'Kopie s polem',
  description:
    'Zkopíruje vybrané prvky N× (count) po vektoru {x, y, z?} v mm: mode spacing (výchozí) = vektor je ' +
    'rozteč jedné kopie, distribute = vektor vede k poslední kopii a kopie se rozdělí rovnoměrně. Prvky: ' +
    'wallIds, slabIds, roofIds (jen v půdorysu), beamIds (i svisle) – např. celá vazba krovu po rozteči ' +
    'vazeb. Vrací id všech kopií.',
  group: 'Úpravy',
  params: S.object(
    {
      wallIds: IDS,
      slabIds: IDS,
      roofIds: IDS,
      beamIds: IDS,
      vector: VECTOR3_SCHEMA,
      count: { type: 'integer', minimum: 1, maximum: MAX_ARRAY_COPIES, description: 'počet kopií' },
      mode: S.enumOf(['spacing', 'distribute'], 'spacing = rozteč, distribute = rozdělit vzdálenost'),
    },
    ['vector', 'count'],
  ),
  run(model, p, ctx) {
    const n = (p.wallIds?.length ?? 0) + (p.slabIds?.length ?? 0) + (p.roofIds?.length ?? 0);
    if (!n && !p.beamIds?.length) fail('invalid', 'Nic není vybráno');
    if (!(Number.isInteger(p.count) && p.count >= 1 && p.count <= MAX_ARRAY_COPIES))
      fail('invalid', `Počet kopií musí být 1–${MAX_ARRAY_COPIES}`);
    const vs = steps(p);
    if (Math.hypot(vs[0]?.x ?? 0, vs[0]?.y ?? 0, vs[0]?.z ?? 0) < 1)
      fail('invalid', 'Vektor kopie je nulový');
    const plan = copyPlanElements(model, p, vs, ctx);
    const beams = (p.beamIds ?? []).map((id) => beamOf(model, id));
    const copies = vs.flatMap((v) => movedBeams(beams, v, ctx.newId));
    return {
      model: putElements(plan.model, copies),
      created: [...plan.created, ...copies.map((b) => b.id)],
    };
  },
});
