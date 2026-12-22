// Výkres atypu sestavy (A5, navrh-atyp-nabytek-2 kap. 5 bod 6): půdorys celé sestavy, pohled A na celé čelo se
// siluetou, řez každým členem a legenda dílců členů (krycí deska je ve výpisu nábytku); 1 : 25, složka Atypy.
// Jeden krok Zpět; opakované volání nic nezdvojí, chybějící pohledy (i řez nového člena) doplní a ořez půdorysu,
// legendu i seznam řezů srovná s aktuálními členy.
import { ATYP_FOLDER, ATYP_SCALE, atypSectionShape, type AtypShape } from '../../cabinet/atyp.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import { DRAFT_DEFAULTS } from '../../drafting/types.ts';
import {
  assemblyFrontShape,
  assemblyPlanCrop,
  assemblySilhouette,
} from '../../furniture-assembly/drawing.ts';
import { memberMarks, orderedMembers } from '../../furniture-assembly/member-order.ts';
import type { AssemblyDrawingRefs, FurnitureAssembly } from '../../furniture-assembly/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { cabinetLegendDef } from '../../schedule/source-cabinets.ts';
import { DEFAULT_FILTER, type ScheduleDef } from '../../schedule/types.ts';
import type { View } from '../../view/types.ts';
import { draftLayer, putDraft } from '../draft/shared.ts';
import { S } from '../schema.ts';
import { newSection } from '../section/shape.ts';
import { putSection } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { assemblyOf, GROUP, putAssembly } from './shared.ts';

interface Ctx {
  readonly a: FurnitureAssembly;
  readonly members: readonly Cabinet[];
  readonly newId: IdGenerator;
  readonly created: Id[];
}

const label = (a: FurnitureAssembly) => a.mark || a.name;

function planView(m: Model, k: Ctx): { m: Model; id: Id } {
  const views = Object.values(m.views).filter((v) => v.storeyId === k.a.storeyId);
  const base = views.find((v) => !v.saved) ?? views[0];
  if (!base) fail('not-found', 'Podlaží sestavy nemá půdorys');
  const view: View = {
    ...base,
    id: k.newId(),
    name: `${label(k.a)} – půdorys`,
    saved: true,
    crop: assemblyPlanCrop(m, k.members),
    scale: ATYP_SCALE,
    folder: ATYP_FOLDER,
  };
  k.created.push(view.id);
  return { m: putView(m, view), id: view.id };
}

function addSection(m: Model, k: Ctx, shape: AtypShape, name: (mark: string) => string, want?: string) {
  const id = k.newId();
  const taken = !want || Object.values(m.sections).some((x) => x.kind === 'section' && x.mark === want);
  const raw = newSection(m, id, 'section', { ...shape, scale: ATYP_SCALE, ...(taken ? {} : { mark: want }) });
  k.created.push(id);
  return { m: putSection(m, { ...raw, name: name(raw.mark) }), id };
}

function front(m: Model, k: Ctx): { m: Model; id: Id } {
  const shape = assemblyFrontShape(m, k.members);
  const s = addSection(m, k, shape, (mk) => `${label(k.a)} – pohled ${mk}`, 'A');
  const did = k.newId();
  const owner = { kind: 'section' as const, sectionId: s.id };
  const out = putDraft(s.m, {
    id: did,
    owner,
    shape: { kind: 'polyline', path: assemblySilhouette(m, k.members, shape) },
    pen: DRAFT_DEFAULTS.pen,
    lineType: DRAFT_DEFAULTS.lineType,
    color: null,
    annotationLayerId: draftLayer(s.m, owner),
    locked: false,
  });
  k.created.push(did);
  return { m: out, id: s.id };
}

function legend(m: Model, k: Ctx): { m: Model; id: Id } {
  const def: ScheduleDef = {
    ...cabinetLegendDef(`${label(k.a)} – legenda`),
    id: k.newId(),
    sortBy: null,
    filter: { ...DEFAULT_FILTER, cabinetIds: k.members.map((c) => c.id) },
    minOpeningArea: 0,
  };
  k.created.push(def.id);
  return { m: { ...m, schedules: { ...m.schedules, [def.id]: def } }, id: def.id };
}

/** Ořez půdorysu a legenda podle aktuálních členů (po přidání / vyjmutí člena). */
function refreshed(m: Model, k: Ctx, r: AssemblyDrawingRefs): Model {
  const ids = k.members.map((c) => c.id);
  const view = r.planViewId ? m.views[r.planViewId] : undefined;
  const def = r.legendId ? m.schedules[r.legendId] : undefined;
  let out = view ? putView(m, { ...view, crop: assemblyPlanCrop(m, k.members) }) : m;
  if (def)
    out = {
      ...out,
      schedules: { ...out.schedules, [def.id]: { ...def, filter: { ...def.filter, cabinetIds: ids } } },
    };
  return out;
}

/** Doplní chybějící pohledy; vrátí model a nové odkazy. */
function withViews(model: Model, k: Ctx): { m: Model; refs: AssemblyDrawingRefs } {
  const r = k.a.drawing ?? {};
  const has = (id: Id | undefined, rec: Readonly<Record<Id, unknown>>) => !!id && !!rec[id];
  let m = model;
  const live = Object.entries(r.sectionIds ?? {}).filter(([id]) => k.members.some((c) => c.id === id));
  const out = { ...r, sectionIds: Object.fromEntries(live) };
  if (!has(r.planViewId, m.views)) ({ m, id: out.planViewId } = planView(m, k));
  if (!has(r.frontId, m.sections)) ({ m, id: out.frontId } = front(m, k));
  const marks = memberMarks(m, k.a);
  for (const c of k.members) {
    if (has(out.sectionIds[c.id], m.sections)) continue;
    const s = addSection(m, k, atypSectionShape(m, c), (mk) => `${marks.get(c.id) ?? c.mark} – řez ${mk}`);
    m = s.m;
    out.sectionIds[c.id] = s.id;
  }
  if (!has(r.legendId, m.schedules)) ({ m, id: out.legendId } = legend(m, k));
  return { m: refreshed(m, k, out), refs: out };
}

export const assemblyCreateDrawingViews = defineCommand<{ assemblyId: Id }>({
  name: 'assembly.createDrawingViews',
  label: 'Výkres atypu sestavy',
  description:
    'Pohledy výkresu atypu sestavy nábytku: půdorys oříznutý kolem celé sestavy (okraj 600 mm), pohled A na ' +
    'čelo celé sestavy se siluetou člověka, svislý řez středem každého člena a legenda dílců členů (krycí deska ' +
    'je ve výpisu nábytku); 1 : 25, složka Atypy. Existující pohledy nezdvojí: chybějící doplní, ořez půdorysu ' +
    'a legendu srovná s aktuálními členy (po přidání / vyjmutí člena zavolej znovu).',
  group: GROUP,
  params: S.object({ assemblyId: S.id }, ['assemblyId']),
  run(model, { assemblyId }, ctx) {
    const a = assemblyOf(model, assemblyId);
    const k: Ctx = { a, members: orderedMembers(model, a), newId: ctx.newId, created: [] };
    if (!k.members.length) fail('invalid', 'Sestava nemá členy');
    const { m, refs } = withViews(model, k);
    return { model: putAssembly(m, { ...assemblyOf(m, assemblyId), drawing: refs }), created: k.created };
  },
});
