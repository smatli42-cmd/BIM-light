// Příkaz Vikýř (prvky stavby 15): klik do roviny hlavní střechy = střed čela; vytvoří vikýř se všemi díly
// najednou (čelo, bočnice, střecha vikýře, otvor v hlavní střeše) a do čela okno (výchozí francouzské).
// Výměny v krovu doplní generátor krovu, krokve vikýře vlastní krov střechy vikýře (follow).
import type { Vec2 } from '../../geometry/index.ts';
import { dot } from '../../geometry/index.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { flatCeilingProblem, flatCeilingWarning, followDormerCeilings } from '../../dormer/ceiling-part.ts';
import { dormerGeometry } from '../../dormer/geometry.ts';
import { sideOverhangNotes } from '../../dormer/side-room.ts';
import { dormerEaveInfo, dormerEaveProblem } from '../../dormer/eave.ts';
import { generateDormer } from '../../dormer/generate.ts';
import { DORMER_SETTINGS_SCHEMA } from '../../dormer/params.ts';
import { DEFAULT_DORMER, type Dormer, type DormerSettings } from '../../dormer/types.ts';
import { defaultDormerType } from '../../dormer/dormer-type.ts';
import { roofGeometry } from '../../roof/planes.ts';
import type { Roof } from '../../roof/types.ts';
import { insidePoly } from '../../roof-frame/spec.ts';
import { roofOf } from '../roof/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkSettings, placeWindows, WINDOW_SCHEMA, type DormerWindow } from './shared.ts';

export interface DormerCreateParams extends Partial<DormerSettings> {
  roofId: Id;
  point?: Vec2;
  edge?: number;
  along?: number;
  status?: Status;
  window?: DormerWindow | false;
}

/** Rovina a poloha z bodu v půdorysu (střed vnějšího líce čela). */
function placeAt(model: Model, roof: Roof, p: Vec2): { edge: number; along: number; eaveDistance: number } {
  const g = roofGeometry(model, roof);
  const plane = g.planes.find((q) => insidePoly(p, q.polygon) && !g.edges[q.edge]?.gable);
  const e = plane && g.edges[plane.edge];
  if (!plane || !e) return fail('invalid', 'Bod neleží v rovině střechy s okapem');
  return {
    edge: plane.edge,
    along: Math.round(dot(e.d, p) - dot(e.d, e.a)),
    eaveDistance: Math.max(0, Math.round(dot(e.n, p) - e.c)),
  };
}

function settingsFor(m: Model, p: DormerCreateParams, typeId: Id, eave: number): DormerSettings {
  return checkSettings(m, {
    ...DEFAULT_DORMER,
    eaveDistance: eave,
    typeId,
    ...Object.fromEntries(
      Object.entries(p).filter(([k, v]) => v !== undefined && k in DORMER_SETTINGS_SCHEMA),
    ),
  } as DormerSettings);
}

/** Nový vikýř zapsaný do modelu i s díly (chyba geometrie = fail). */
export function createDormer(
  model: Model,
  p: DormerCreateParams,
  newId: IdGenerator,
  variant: Dormer['variant'],
) {
  const roof = roofOf(model, p.roofId);
  const at = p.point ? placeAt(model, roof, p.point) : null;
  const edge = p.edge ?? at?.edge ?? fail('invalid-params', 'Chybí point nebo edge');
  const along = p.along ?? at?.along ?? fail('invalid-params', 'Chybí point nebo along');
  const wt = p.typeId ? { model, typeId: p.typeId } : defaultDormerType(model, newId);
  const settings = settingsFor(wt.model, p, wt.typeId, at?.eaveDistance ?? DEFAULT_DORMER.eaveDistance);
  const d: Dormer = {
    id: newId(),
    roofId: roof.id,
    edge,
    along,
    status: p.status ?? 'new',
    variant,
    settings,
    removed: [],
  };
  const geo = dormerGeometry(wt.model, roof, d);
  if (typeof geo === 'string') return fail('invalid', geo);
  const low = dormerEaveProblem(wt.model, roof, d, geo);
  if (low) fail('invalid', low);
  const high = flatCeilingProblem(wt.model, d);
  if (high) fail('invalid', high);
  const built = generateDormer({ ...wt.model, dormers: { ...wt.model.dormers, [d.id]: d } }, d, newId);
  const m = followDormerCeilings(model, built, newId);
  return {
    model: m,
    dormer: d,
    notes: sideOverhangNotes(wt.model, roof, d, geo),
  };
}

export const dormerCreate = defineCommand<DormerCreateParams>({
  name: 'dormer.create',
  label: 'Vikýř',
  description:
    'Vloží vikýř typu typeId (bez něj výchozí typ „Pultový – dřevěná rámová stěna“, zkopíruje se do projektu) ' +
    'do roviny hlavní střechy roofId (Archicad Dormer / Revit Dormer Opening): point = bod ' +
    'v půdorysu, kde má být střed vnějšího líce čela (rovina a odstup od okapu se z něj spočítají), nebo ' +
    'edge (index okapové hrany) a along (střed čela od začátku hrany, mm). Vytvoří všechny díly najednou jako ' +
    'samostatné prvky: čelní stěnu a dvě bočnice s napojenými rohy (spodek na horním líci hlavní střechy, vršek pod střechou ' +
    'vikýře), pultovou střechu vikýře (přesahy, krokve, když má hlavní střecha krov) a otvor v hlavní ' +
    'střeše až k úžlabí; krov hlavní střechy dostane výměny; u čela v líci fasády dostane nadezdívka pod čelem ' +
    'otvor (přerušení). eave hollow = dutý bedněný okap vikýře (výška čela eaveHeight, spodek podhledu vrací ' +
    'dormer.list). flatCeiling = rovný podhled ve vikýři ve světlé výšce clearHeight od podlahy místnosti. window = okno v čele (template / typeId, count, ' +
    'sill nad spodkem čela), výchozí jedno okno (u čela v líci fasády francouzské); false = bez okna. Ručně upravený díl se ' +
    'zamkne. Vrací [id vikýře, id dílů, id oken].',
  group: 'Střecha',
  icon: 'roof',
  params: S.object(
    {
      roofId: S.id,
      point: S.point,
      edge: { type: 'integer', minimum: 0, description: 'index okapové hrany hlavní střechy' },
      along: S.number('střed čela od začátku hrany (mm)'),
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
      window: { oneOf: [WINDOW_SCHEMA, { type: 'boolean', enum: [false] }], description: 'okno v čele' },
      ...DORMER_SETTINGS_SCHEMA,
    },
    ['roofId'],
  ),
  run(model, p, ctx) {
    const { model: m, dormer, notes } = createDormer(model, p, ctx.newId, ctx.variant);
    const w =
      p.window === false ? { model: m, ids: [], notes: [] } : placeWindows(m, dormer, p.window ?? {}, ctx);
    const warnings = [dormerEaveInfo(w.model, dormer)?.warning, flatCeilingWarning(w.model, dormer)];
    const parts = Object.keys(w.model.elements).filter((id) => !model.elements[id]);
    const holes = Object.keys(w.model.slabOpenings).filter((id) => !model.slabOpenings[id]);
    return {
      model: w.model,
      created: [dormer.id, ...parts, ...holes, ...w.ids],
      notes: [...notes, ...w.notes, ...warnings.filter((x): x is string => !!x)],
    };
  },
});
