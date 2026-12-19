// Vlastní kóty editoru sestavy (připomínka uživatele k A5d 3, Rozhodl Code A5d-12): přidat, smazat a přepsat
// číslo (posune konec společného dílu). Body jsou v soustavě pohledu sestavy, odkazy na hrany kusů drží kótu
// u posunutého dílu (furniture-assembly/user-dims.ts).
import {
  assemblyDimMove,
  assemblyDimRefs,
  dimEnds,
  dimHorizontal,
} from '../../furniture-assembly/user-dims.ts';
import { ASSEMBLY_DIM_VIEWS, type AssemblyDimView } from '../../furniture-assembly/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { assemblyOf, GROUP, putAssembly } from './shared.ts';
import { assemblyUpdateSharedPart } from './shared-part.ts';

const nextId = (ids: readonly string[]) => {
  let n = 1;
  while (ids.includes(`k${n}`)) n++;
  return `k${n}`;
};

export const assemblyAddDim = defineCommand<{
  assemblyId: Id;
  view: AssemblyDimView;
  points: Vec2[];
  offset: number;
}>({
  name: 'assembly.addDim',
  label: 'Kóta sestavy',
  description:
    'Vlastní kóta v editoru sestavy mezi dvěma body pohledu view (plan = půdorys, body x po ose sestavy / ' +
    'y dozadu od čela; front = čelo, body x / z nahoru; mm v soustavě sestavy – obálky kusů a dílů vrací ' +
    'assembly.dims › pieces). Vodorovná / svislá podle bodů; bod na hraně kusu nebo dílu se k ní přichytí ' +
    '(kóta jde s dílem). offset = odsazení kótovací čáry od prvního bodu (mm). Vrací id.',
  group: GROUP,
  params: S.object(
    {
      assemblyId: S.id,
      view: S.enumOf(ASSEMBLY_DIM_VIEWS, 'pohled: plan / front'),
      points: { type: 'array', items: S.point, minItems: 2, maxItems: 2, description: 'dva body kóty' },
      offset: S.number('odsazení kótovací čáry od prvního bodu (mm)'),
    },
    ['assemblyId', 'view', 'points', 'offset'],
  ),
  run(model, { assemblyId, view, points, offset }) {
    const a = assemblyOf(model, assemblyId);
    if (![...points.flatMap((p) => [p.x, p.y]), offset].every(Number.isFinite))
      fail('invalid-params', 'points, offset: konečná čísla');
    const [p, q] = dimEnds(points);
    if (Math.abs(dimHorizontal(points) ? q.x - p.x : q.y - p.y) < 1)
      fail('invalid-params', 'points: kóta potřebuje dva různé body');
    const pts = points.map((x) => ({ x: x.x, y: x.y }));
    const refs = assemblyDimRefs(model, a, view, pts);
    const dims = a.dims ?? [];
    const id = nextId(dims.map((d) => d.id));
    const dim = { id, view, points: pts, offset, ...(refs.some(Boolean) && { refs }) };
    return { model: putAssembly(model, { ...a, dims: [...dims, dim] }), created: [id] };
  },
});

export const assemblyDeleteDims = defineCommand<{ assemblyId: Id; dimIds: string[] }>({
  name: 'assembly.deleteDims',
  label: 'Smazat kóty sestavy',
  description: 'Smaže vlastní kóty editoru sestavy (id z assembly.dims).',
  group: GROUP,
  params: S.object({ assemblyId: S.id, dimIds: { type: 'array', items: { type: 'string' }, minItems: 1 } }, [
    'assemblyId',
    'dimIds',
  ]),
  run(model, { assemblyId, dimIds }) {
    const a = assemblyOf(model, assemblyId);
    const missing = dimIds.find((d) => !a.dims?.some((x) => x.id === d));
    if (missing) fail('not-found', `Kóta ${missing} v sestavě ${a.mark} není`);
    const dims = (a.dims ?? []).filter((d) => !dimIds.includes(d.id));
    const { dims: _, ...rest } = a;
    return { model: putAssembly(model, dims.length ? { ...a, dims } : rest) };
  },
});

export const assemblySetDimValue = defineCommand<{ assemblyId: Id; dimId: string; value: number; move?: Id }>(
  {
    name: 'assembly.setDimValue',
    label: 'Číslo kóty sestavy',
    description:
      'Přepíše číslo vlastní kóty sestavy: konec společného dílu, ke kterému kóta vede (druhý bod, jinak první), ' +
      'se posune tak, aby kóta měla hodnotu value (mm); odkud se měří, zůstane. Jen vodorovná kóta ke konci dílu. ' +
      'move = id společného dílu, který se má hýbat (vybraný díl, Revit), když kóta vede k víc dílům.',
    group: GROUP,
    params: S.object(
      { assemblyId: S.id, dimId: { type: 'string' }, value: S.number('nová hodnota (mm)'), move: S.id },
      ['assemblyId', 'dimId', 'value'],
    ),
    run(model, { assemblyId, dimId, value, move }, ctx) {
      const a = assemblyOf(model, assemblyId);
      if (!Number.isFinite(value) || value < 0) fail('invalid-params', 'value: nezáporné číslo (mm)');
      const r = assemblyDimMove(model, a, dimId, value, move);
      if ('error' in r) fail('invalid', r.error);
      return assemblyUpdateSharedPart.run(model, r.params as never, ctx);
    },
  },
);
