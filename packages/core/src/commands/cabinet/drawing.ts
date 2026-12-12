// Výkres atypu skříně N2a (STAV-nabytek 82): pohledy atypu (půdorys s výřezem, pohled A, řez B, legenda,
// silueta) jedním příkazem a volba řetězových kót pohledu. Jeden krok Zpět; opakované volání nic nezdvojí.
import {
  ATYP_FOLDER,
  ATYP_SCALE,
  atypFrontShape,
  atypPlanCrop,
  atypSectionShape,
  atypSilhouette,
} from '../../cabinet/atyp.ts';
import type { Cabinet, CabinetDrawingRefs } from '../../cabinet/types.ts';
import { DRAFT_DEFAULTS } from '../../drafting/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { cabinetLegendDef } from '../../schedule/source-cabinets.ts';
import { DEFAULT_FILTER, type ScheduleDef } from '../../schedule/types.ts';
import type { Section } from '../../section/types.ts';
import type { View } from '../../view/types.ts';
import { draftLayer, putDraft } from '../draft/shared.ts';
import { S } from '../schema.ts';
import { newSection } from '../section/shape.ts';
import { putSection } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

interface Ctx {
  readonly c: Cabinet;
  readonly newId: IdGenerator;
  readonly created: Id[];
}

const label = (c: Cabinet) => c.mark || c.name;

/** Půdorys atypu: kopie pohledu podlaží skříně s výřezem kolem skříně, 1 : 25, složka Atypy. */
function planView(m: Model, k: Ctx): { m: Model; id: Id } {
  const views = Object.values(m.views).filter((v) => v.storeyId === k.c.storeyId);
  const base = views.find((v) => !v.saved) ?? views[0];
  if (!base) fail('not-found', 'Podlaží skříně nemá půdorys');
  const view: View = {
    ...base,
    id: k.newId(),
    name: `${label(k.c)} – půdorys`,
    saved: true,
    crop: atypPlanCrop(m, k.c),
    scale: ATYP_SCALE,
    folder: ATYP_FOLDER,
  };
  k.created.push(view.id);
  return { m: putView(m, view), id: view.id };
}

function section(m: Model, k: Ctx, front: boolean): { m: Model; id: Id } {
  const shape = front ? atypFrontShape(m, k.c) : atypSectionShape(m, k.c);
  const id = k.newId();
  // Pohled A je řez s rovinou před čelem (pohledy budovy značku v půdorysu nemají; vzor 3a má u A šipku).
  // Vzor má A / B; je-li písmeno už obsazené (jiná skříň, řez budovy), další volné – značky se neopakují.
  const want = front ? 'A' : 'B';
  const taken = Object.values(m.sections).some((x) => x.kind === 'section' && x.mark === want);
  const raw = newSection(m, id, 'section', { ...shape, scale: ATYP_SCALE, ...(taken ? {} : { mark: want }) });
  const s: Section = { ...raw, name: `${label(k.c)} – ${front ? 'pohled' : 'řez'} ${raw.mark}` };
  k.created.push(id);
  let out = putSection(m, s);
  if (front) {
    const did = k.newId();
    const owner = { kind: 'section' as const, sectionId: id };
    out = putDraft(out, {
      id: did,
      owner,
      shape: { kind: 'polyline', path: atypSilhouette(m, k.c, shape) },
      pen: DRAFT_DEFAULTS.pen,
      lineType: DRAFT_DEFAULTS.lineType,
      color: null,
      annotationLayerId: draftLayer(out, owner),
      locked: false,
    });
    k.created.push(did);
  }
  return { m: out, id };
}

function legend(m: Model, k: Ctx): { m: Model; id: Id } {
  const def: ScheduleDef = {
    ...cabinetLegendDef(`${label(k.c)} – legenda`),
    id: k.newId(),
    sortBy: null,
    filter: { ...DEFAULT_FILTER, cabinetIds: [k.c.id] },
    minOpeningArea: 0,
  };
  k.created.push(def.id);
  return { m: { ...m, schedules: { ...m.schedules, [def.id]: def } }, id: def.id };
}

export const cabinetCreateDrawingViews = defineCommand<{ cabinetId: Id }>({
  name: 'cabinet.createDrawingViews',
  label: 'Výkres atypu',
  description:
    'Pohledy výkresu atypu skříně: půdorys oříznutý kolem skříně (okraj 600 mm), pohled A na čelo se siluetou ' +
    'člověka a svislý řez B středem skříně (okolí z modelu), legenda dílců jen této skříně; 1 : 25, složka ' +
    'Atypy. Existující pohledy nezdvojí (chybějící doplní). Seznam: dotaz cabinet.drawing.',
  group: GROUP,
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run(model, { cabinetId }, ctx) {
    const c = cabinetOf(model, cabinetId);
    const k: Ctx = { c, newId: ctx.newId, created: [] };
    const r = c.drawing ?? {};
    let m = model;
    const has = (id: Id | undefined, rec: Readonly<Record<Id, unknown>>) => !!id && !!rec[id];
    const refs: { -readonly [K in keyof CabinetDrawingRefs]: CabinetDrawingRefs[K] } = { ...r };
    if (!has(r.planViewId, m.views)) {
      const v = planView(m, k);
      m = v.m;
      refs.planViewId = v.id;
    }
    for (const front of [true, false]) {
      const key = front ? 'frontId' : 'sectionId';
      if (has(r[key], m.sections)) continue;
      const s = section(m, k, front);
      m = s.m;
      refs[key] = s.id;
    }
    if (!has(r.legendId, m.schedules)) {
      const l = legend(m, k);
      m = l.m;
      refs.legendId = l.id;
    }
    if (!k.created.length) return { model };
    return { model: putCabinet(m, { ...cabinetOf(m, cabinetId), drawing: refs }), created: k.created };
  },
});

export const cabinetSetViewChains = defineCommand<{ sectionId: Id; chains: boolean }>({
  name: 'cabinet.setViewChains',
  label: 'Kóty skříní po dílcích',
  description:
    'Vlastnost pohledu / řezu: chains = automatické kóty skříní i po dílcích (řetěz dílců a řetěz čel s „1/n“ ' +
    'u stejného dělení); false = jen hlavní kóty (výchozí, rozhodnutí uživatele 2026-12-11).',
  group: GROUP,
  params: S.object({ sectionId: S.id, chains: { type: 'boolean' } }, ['sectionId', 'chains']),
  run(model, { sectionId, chains }) {
    const s = model.sections[sectionId];
    if (!s) fail('not-found', 'Řez / pohled neexistuje');
    const { cabinetChains: _old, ...rest } = s;
    return { model: putSection(model, chains ? { ...rest, cabinetChains: true } : rest) };
  },
});
