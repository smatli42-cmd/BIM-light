// Vzhled čel najednou (maketa-menu-nabytku, Vzhled čel a Úchytky › „Použít na“): styl, usazení, úchytka a její poloha pro jedno
// pole čel, celou skříň, nebo všechny kusy sestavy. Jeden příkaz a jeden krok Zpět; čelo, kam se styl nevejde, zůstane.
import { frontFields, isLookFront } from '../../cabinet/front-fields.ts';
import { FRONT_STYLE_TEMPLATES } from '../../cabinet/front-style.ts';
import {
  HANDLE_ORIENTS,
  HANDLE_PLACES,
  type HandleOrient,
  type HandlePlace,
} from '../../cabinet/handle-type.ts';
import { DOOR_OVERLAYS, type DoorOverlay } from '../../cabinet/types.ts';
import { assemblyMembers } from '../../furniture-assembly/members.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { GridPath } from '../../panel-grid/types.ts';
import { assemblyOf } from '../assembly/shared.ts';
import { S } from '../schema.ts';
import { CommandFailure, defineCommand, fail, type CommandContext, type CommandResult } from '../types.ts';
import { FRONT_PATH } from './front-grid.ts';
import { cabinetSetFront } from './front-set.ts';
import { cabinetSetFrontStyle } from './front-style-set.ts';
import { HANDLE_PARAM_DOC, HANDLE_SCHEMA, type HandleParam } from './handle-type.ts';
import { cabinetSetHandle } from './handle.ts';
import { corpusOf, GROUP } from './shared.ts';
import { cabinetSetSpace } from './spaces.ts';

interface Params {
  assemblyId?: Id;
  cabinetId?: Id;
  path?: GridPath;
  fronts?: boolean;
  styleId?: Id | null;
  template?: string;
  overlay?: DoorOverlay;
  handle?: HandleParam | null;
  orient?: HandleOrient | null;
  place?: HandlePlace | null;
  side?: number | null;
  edge?: number | null;
}

interface At {
  readonly cabinetId: Id;
  readonly path: GridPath;
  readonly fronts: boolean;
}

/** Pole, kterých se změna týká. */
function targetsOf(model: Model, p: Params): At[] {
  if (!!p.assemblyId === !!p.cabinetId) fail('invalid-params', 'Zadej assemblyId, nebo cabinetId');
  if (p.path) {
    if (!p.cabinetId) fail('invalid-params', 'path patří k cabinetId');
    return [{ cabinetId: corpusOf(model, p.cabinetId as Id).id, path: p.path, fronts: !!p.fronts }];
  }
  const pieces = p.assemblyId
    ? assemblyMembers(model, assemblyOf(model, p.assemblyId))
    : [corpusOf(model, p.cabinetId as Id)];
  const all = pieces.flatMap((c) =>
    frontFields(c)
      .filter((f) => isLookFront(f.cell))
      .map((f) => ({ cabinetId: c.id, path: f.path, fronts: f.fronts })),
  );
  return all.length ? all : fail('invalid', 'Nejsou tu dvířka ani zásuvky – nejdřív dej přihrádkám čela');
}

type Step = (m: Model, at: At, ctx: CommandContext) => CommandResult;

/** Kroky změny jednoho pole: styl, usazení s úchytkou, poloha úchytky. */
function stepsOf(p: Params): Step[] {
  const out: Step[] = [];
  if (p.template || p.styleId !== undefined)
    out.push((m, at, ctx) =>
      cabinetSetFrontStyle.run(
        m,
        { ...at, ...(p.template ? { template: p.template } : { styleId: p.styleId ?? null }) },
        ctx,
      ),
    );
  if (p.overlay || p.handle !== undefined)
    out.push((m, { fronts, ...at }, ctx) => {
      const patch = {
        ...at,
        ...(p.overlay && { overlay: p.overlay }),
        ...(p.handle !== undefined && { handle: p.handle }),
      };
      return fronts ? cabinetSetFront.run(m, patch, ctx) : cabinetSetSpace.run(m, patch, ctx);
    });
  const place = Object.fromEntries(
    (['orient', 'place', 'side', 'edge'] as const).flatMap((k) => (p[k] === undefined ? [] : [[k, p[k]]])),
  );
  if (Object.keys(place).length) out.push((m, at, ctx) => cabinetSetHandle.run(m, { ...at, ...place }, ctx));
  return out.length
    ? out
    : fail(
        'invalid-params',
        'Zadej styleId nebo template, overlay, handle, nebo orient / place / side / edge',
      );
}

const orNull = (x: object) => ({ oneOf: [x, { type: 'null' }] });

export const cabinetSetFrontLook = defineCommand<Params>({
  name: 'cabinet.setFrontLook',
  label: 'Vzhled čel',
  description:
    'Vzhled čel najednou: styl (styleId / template, null = hladké), usazení na korpusu overlay, úchytka handle a její ' +
    'poloha orient / place / side / edge (jako cabinet.setHandle). Rozsah: assemblyId = všechny kusy sestavy, ' +
    'cabinetId = celá skříň, cabinetId + path = jen jedno pole čel (fronts = true u nezávislých čel). Čela, kam se ' +
    'rám nebo úchytka nevejde, zůstanou a příkaz to ohlásí. ' +
    HANDLE_PARAM_DOC,
  group: GROUP,
  examples: [
    { cabinetId: 'CABINET_1', template: 'ramove-dub' },
    {
      assemblyId: 'ASSEMBLY_1',
      handle: { template: 'handleBar', params: { length: 192 } },
      orient: 'horizontal',
      place: 'top',
    },
  ],
  params: S.object(
    {
      assemblyId: { ...S.id, description: 'sestava: všechny její kusy' },
      cabinetId: { ...S.id, description: 'skříň: všechna čela, nebo pole path' },
      path: FRONT_PATH,
      fronts: { type: 'boolean', description: 'true = path je pole nezávislých čel (cabinet.fronts)' },
      styleId: { ...orNull(S.id), description: 'styl čela projektu (frontStyle.list), null = hladké' },
      template: S.enumOf(
        FRONT_STYLE_TEMPLATES.map((t) => t.key),
        'místo styleId šablona stylu',
      ),
      overlay: S.enumOf(DOOR_OVERLAYS, 'usazení: full naložené / half polonaložené / inset vložené'),
      handle: HANDLE_SCHEMA,
      orient: orNull(S.enumOf(HANDLE_ORIENTS, 'madlo svisle / vodorovně')),
      place: orNull(S.enumOf(HANDLE_PLACES, 'výška na čele: nahoře / uprostřed / dole')),
      side: orNull(S.number('odsazení osy od hrany dvířek (mm)', { minimum: 0, maximum: 1000 })),
      edge: orNull(S.number('odsazení od horní / dolní hrany (mm)', { minimum: 0, maximum: 1000 })),
    },
    [],
  ),
  run(model, p, ctx) {
    const steps = stepsOf(p);
    const notes = new Set<string>();
    const left: string[] = [];
    let m = model;
    for (const at of targetsOf(model, p)) {
      const problem = applyAt(m, at, steps, ctx, notes, (next) => (m = next));
      if (!problem) continue;
      if (p.path) throw problem;
      left.push(problem.message);
    }
    if (m === model && left[0]) fail('invalid', left[0]);
    if (left.length) notes.add(`Beze změny zůstalo polí s čely: ${left.length}. ${left[0]}`);
    return notes.size ? { model: m, notes: [...notes] } : { model: m };
  },
});

/** Provede kroky na jednom poli; když některý nejde, pole zůstane celé beze změny a vrátí se důvod. */
function applyAt(
  model: Model,
  at: At,
  steps: readonly Step[],
  ctx: CommandContext,
  notes: Set<string>,
  done: (m: Model) => void,
): CommandFailure | null {
  let m = model;
  const said: string[] = [];
  try {
    for (const step of steps) {
      const r = step(m, at, ctx);
      m = r.model;
      said.push(...(r.notes ?? []));
    }
  } catch (e) {
    if (e instanceof CommandFailure) return e;
    throw e;
  }
  for (const n of said) notes.add(n);
  done(m);
  return null;
}
