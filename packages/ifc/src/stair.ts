// Schodiště v IFC (katalog-schodiste 36–37; připomínka uživatele 2026-12-02 – čtyři konstrukce): IfcStair
// v podlaží (PredefinedType z tvaru – rovné, dvouramenné rovné, do L, do U), agreguje díly (IfcRelAggregates):
// IfcStairFlight za rameno (stupně / deska ramene; NumberOfRisers, NumberOfTreads, RiserHeight, TreadLength),
// IfcSlab LANDING za podestu (i s rámem), IfcMember STRINGER za schodnici ramene, IfcMember POST za sloupek
// pod podestou, IfcFooting PAD_FOOTING za patku sloupku a patku pod nástupem (S5a, rozhodnutí S1 17).
// Tělo dílů = IfcFacetedBrep z konvexních těles jádra (stejná jako 3D). GlobalId dílů odvozené z GlobalId
// schodiště + klíče dílu. IfcStairType: ElementType = konstrukce (Monolitické, Trámové, Konzolové, S bočními
// schodnicemi). Pset_StairCommon: NumberOfRiser, NumberOfTreads, RiserHeight, TreadLength, Status.
import {
  STAIR_STRUCTURE_NAMES,
  stairGeometry,
  stairAllSolidsOf,
  type Id,
  type Model,
  type Stair,
  type StairGeometry,
  type StairSolid,
  type Status,
} from '@bim-light/core';
import { type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { convexBrep, hasVolume } from './brep.ts';
import { en, int, real, str, typed, type Raw } from './step.ts';

const STATUS: Record<Status, string> = { existing: 'EXISTING', demolished: 'DEMOLISH', new: 'NEW' };
type Storey = { placement: Raw; elevation: number };

/** PredefinedType IfcStair z tvaru ramen (IFC 4 IfcStairTypeEnum). */
export function stairPredefined(g: StairGeometry): string {
  const runs = g.layout.runs;
  const [first, last] = [runs[0], runs[runs.length - 1]];
  if (!first || !last) return 'STRAIGHT_RUN_STAIR';
  // Zabíhavé stupně (S4a): směr na konci ramene = kolmice k poslední hraně.
  const out = (r: typeof last) => {
    const e = r.edges[r.edges.length - 1];
    if (!r.winders || !e) return r.dir;
    const d = { x: e[1].x - e[0].x, y: e[1].y - e[0].y };
    const l = Math.hypot(d.x, d.y) || 1;
    return { x: -d.y / l, y: d.x / l };
  };
  // Po oblouku (K4b): s vřetenem SPIRAL_STAIR, jinak CURVED_RUN_STAIR (IFC 4 IfcStairTypeEnum).
  if (runs.some((r) => r.arc)) return isSpiral(g) ? 'SPIRAL_STAIR' : 'CURVED_RUN_STAIR';
  if (runs.some((r) => r.winders)) {
    const [a, b] = [first.dir, out(last)];
    const dot = a.x * b.x + a.y * b.y;
    if (Math.abs(dot) < 0.01) return 'QUARTER_WINDING_STAIR';
    if (dot < -0.99) return 'HALF_WINDING_STAIR';
    return 'USERDEFINED';
  }
  if (runs.length <= 1) return 'STRAIGHT_RUN_STAIR';
  const [a, b] = [first.dir, last.dir];
  const dot = a.x * b.x + a.y * b.y;
  if (runs.length === 2 && dot > 0.99) return 'TWO_STRAIGHT_RUN_STAIR';
  if (runs.length === 2 && Math.abs(dot) < 0.01) return 'QUARTER_TURN_STAIR';
  if (runs.length === 2 && dot < -0.99) return 'HALF_TURN_STAIR';
  return 'USERDEFINED';
}

const isSpiral = (g: StairGeometry) =>
  !!g.type.assembly?.parts.some((p) => p.kind === 'member' && p.at === 'center');

/** IfcStairFlightTypeEnum ramene: SPIRAL (kolem vřetena), CURVED (po oblouku), WINDER, STRAIGHT. */
function flightType(g: StairGeometry, run: StairGeometry['layout']['runs'][number] | undefined): string {
  if (run?.arc) return isSpiral(g) ? 'SPIRAL' : 'CURVED';
  return run?.winders ? 'WINDER' : 'STRAIGHT';
}

/** Díly schodiště podle klíče tělesa: rameno, schodnice ramene, vřeteno, podesta. */
function groups(solids: readonly StairSolid[]): Map<string, StairSolid[]> {
  const out = new Map<string, StairSolid[]>();
  for (const s of solids) {
    if (!hasVolume(s.faces)) continue;
    const p = s.key.split(':');
    const key =
      p[0] === 'landing'
        ? `landing:${p[1]}`
        : p[0] === 'footing'
          ? s.key
          : p[0] === 'support'
            ? p[2] === 'footing'
              ? s.key
              : `support:${p[1]}`
            : p[2] === 'stringer' || p[2] === 'member'
              ? `run:${p[1]}:${p[2]}:${p[3]}`
              : `run:${p[1]}`;
    out.set(key, [...(out.get(key) ?? []), s]);
  }
  return out;
}

const prop = (c: IfcContext, n: string, v: Raw) => c.w.add('IfcPropertySingleValue', [str(n), null, v, null]);
const measure = (t: string, v: number): Raw => typed(t, { raw: real(v) });

function writePart(
  c: IfcContext,
  m: Model,
  s: Stair,
  g: StairGeometry,
  key: string,
  list: StairSolid[],
  st: Storey,
  mats: Map<Id, Raw>,
): Raw {
  const local = (f: readonly { x: number; y: number; z: number }[]) =>
    f.map((p) => ({ x: p.x, y: p.y, z: p.z - st.elevation }));
  const rep = c.w.add('IfcShapeRepresentation', [
    c.body,
    str('Body'),
    str('Brep'),
    list.map((x) => convexBrep(c, x.faces.map(local))),
  ]);
  const body = c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
  const place = c.w.add('IfcLocalPlacement', [st.placement, c.origin]);
  const gid = str(derivedGlobalId(`${s.id}/${key}`));
  const head = [gid, null, str(key), null, null, place, body, null];
  const p = key.split(':');
  let e: Raw;
  if (p[0] === 'landing') e = c.w.add('IfcSlab', [...head, en('LANDING')]);
  else if (p[0] === 'footing' || p[2] === 'footing') e = c.w.add('IfcFooting', [...head, en('PAD_FOOTING')]);
  else if (p[0] === 'support') e = c.w.add('IfcMember', [...head, en('POST')]);
  else if (p[2] === 'stringer') e = c.w.add('IfcMember', [...head, en('STRINGER')]);
  else if (p[2] === 'member') e = c.w.add('IfcMember', [...head, en('POST')]);
  else {
    const run = g.layout.runs[Number(p[1]) - 1];
    // Výška a šířka stupně ramene (ramena se po úpravě stopy nebo špendlíkem můžou lišit).
    const n = [
      int(run?.risers ?? 0),
      int(run?.treads ?? 0),
      run?.rise ?? g.steps.riser,
      run?.going || g.steps.tread,
    ];
    e = c.w.add('IfcStairFlight', [...head, ...n, en(flightType(g, run))]);
  }
  const matId = list[0]?.materialId ?? g.type.materialId;
  if (matId)
    c.w.add('IfcRelAssociatesMaterial', [
      str(derivedGlobalId(`${s.id}/${key}/material`)),
      null,
      null,
      null,
      [e],
      material(c, m, mats, matId),
    ]);
  return e;
}

function writePset(c: IfcContext, s: Stair, g: StairGeometry, e: Raw) {
  const props = [
    prop(c, 'NumberOfRiser', typed('IFCCOUNTMEASURE', int(g.steps.risers))),
    prop(c, 'NumberOfTreads', typed('IFCCOUNTMEASURE', int(g.layout.treads.length))),
    prop(c, 'RiserHeight', measure('IFCPOSITIVELENGTHMEASURE', g.steps.riser)),
    prop(c, 'TreadLength', measure('IFCPOSITIVELENGTHMEASURE', g.steps.tread)),
    c.w.add('IfcPropertyEnumeratedValue', [
      str('Status'),
      null,
      [typed('IFCLABEL', str(STATUS[s.status]))],
      null,
    ]),
  ];
  const pset = c.w.add('IfcPropertySet', [
    str(derivedGlobalId(`${s.id}/pset`)),
    null,
    str('Pset_StairCommon'),
    null,
    props,
  ]);
  c.w.add('IfcRelDefinesByProperties', [
    str(derivedGlobalId(`${s.id}/pset-rel`)),
    null,
    null,
    null,
    [e],
    pset,
  ]);
}

/** Zapíše schodiště; vrací entity po podlažích, po typech a podle id (pro vztahy a skupiny). */
export function writeStairs(
  c: IfcContext,
  m: Model,
  stairs: readonly Stair[],
  storeys: ReadonlyMap<Id, Storey>,
) {
  const byId = new Map<Id, Raw>();
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  const types = new Map<Id, Raw>();
  const mats = new Map<Id, Raw>();
  for (const s of stairs)
    c.report.attempt('stair', s.id, () => {
      const st = storeys.get(s.storeyId);
      if (!st) return `podlaží ${s.storeyId} neexistuje`;
      const g = stairGeometry(m, s);
      if (typeof g === 'string') return g;
      const kind = STAIR_STRUCTURE_NAMES[g.type.structure];
      const type =
        types.get(s.typeId) ??
        c.w.add('IfcStairType', [
          str(derivedGlobalId(`${s.typeId}/stair-type`)),
          null,
          str(g.type.name),
          null,
          null,
          null,
          null,
          str(g.type.mark),
          str(kind),
          en('NOTDEFINED'),
        ]);
      types.set(s.typeId, type);
      const place = c.w.add('IfcLocalPlacement', [st.placement, c.origin]);
      const e = c.w.add('IfcStair', [
        str(modelGlobalId(s.id)),
        null,
        str(g.type.name),
        null,
        str(kind),
        place,
        null,
        str(g.type.mark),
        en(stairPredefined(g)),
      ]);
      const parts = [...groups(stairAllSolidsOf(m, s, g))].map(([key, list]) =>
        writePart(c, m, s, g, key, list, st, mats),
      );
      c.w.add('IfcRelAggregates', [str(derivedGlobalId(`${s.id}/parts`)), null, null, null, e, parts]);
      writePset(c, s, g, e);
      byId.set(s.id, e);
      byStorey.set(s.storeyId, [...(byStorey.get(s.storeyId) ?? []), e]);
      byType.set(s.typeId, { type, els: [...(byType.get(s.typeId)?.els ?? []), e] });
    });
  return { byStorey, byType, byId };
}
