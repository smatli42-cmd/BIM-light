// Dotazy k trasování (připomínka uživatele 2026-12-01; základy 6, 15, 20): co je odkaz aktivního podlaží
// a kam se v půdorysu přichytí bod – i k prvkům odkazu, stejně jako myš v okně se zapnutým trasováním.
// Zapnutí trasování je volba obrazovky, ne model (STAV-rozhrani, Rozhodl Code), proto příkaz není.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { allBeams } from '../beam/queries.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { allSlabs } from '../slab/queries.ts';
import { allWalls } from '../wall/queries.ts';
import { snapPoint } from '../snap/resolve.ts';
import { snapTrace } from '../snap/trace-snap.ts';
import { traceStoreyOf, type TraceRef } from '../trace/ref.ts';
import { defineQuery } from './types.ts';

const REF = {
  type: 'string',
  description: "Odkaz: 'below' = podlaží níž (výchozí), 'above' = výš, nebo id konkrétního podlaží",
} as const;

const r1 = (v: number) => Math.round(v * 10) / 10;

function needStorey(m: Model, id: string) {
  return m.storeys[id] ?? fail('not-found', `Podlaží ${id} neexistuje`);
}

export const traceReference = defineQuery<{ storeyId: string; ref?: TraceRef }, unknown>({
  name: 'trace.reference',
  label: 'Odkaz trasování',
  description:
    'Které podlaží je odkazem trasování pro aktivní podlaží storeyId (šedá kresba jiného podlaží pod ' +
    'aktivním, Archicad Trace / Revit Underlay). Vrací {storeyId, name, elevation, walls, slabs, roofs, ' +
    'beams} odkazu, nebo storeyId null, když odkaz není (nic níž / výš).',
  group: 'Projekt',
  params: S.object({ storeyId: S.id, ref: REF }, ['storeyId']),
  run: (m, p) => {
    needStorey(m, p.storeyId);
    const id = traceStoreyOf(m, p.storeyId, p.ref ?? 'below');
    const st = id ? m.storeys[id] : undefined;
    if (!id || !st) return { storeyId: null };
    const on = (o: { storeyId: string }) => o.storeyId === id;
    return {
      storeyId: id,
      name: st.name,
      elevation: st.elevation,
      walls: allWalls(m).filter(on).length,
      slabs: allSlabs(m).filter(on).length,
      roofs: allRoofs(m).filter(on).length,
      beams: allBeams(m).filter(on).length,
    };
  },
});

interface SnapParams {
  storeyId: string;
  point: { x: number; y: number };
  from?: { x: number; y: number };
  traceStoreyId?: string;
  tolerance?: number;
}

export const planSnapPoint = defineQuery<SnapParams, unknown>({
  name: 'plan.snapPoint',
  label: 'Přichycení v půdorysu',
  description:
    'Přichytí bod půdorysu podlaží storeyId (mm) jako myš: konec, průsečík, střed, líc, osa stěny, roh a ' +
    'hrana desky / střechy / trámu; s traceStoreyId i k prvkům odkazu trasování (label končí „· odkaz“, ' +
    'traced true; bod je v rovině aktivního podlaží). from = předchozí bod (kolmo). Tolerance mm (výchozí ' +
    '50). Vrací {x, y, label, traced, snapped}.',
  group: 'Projekt',
  params: S.object(
    {
      storeyId: S.id,
      point: S.point,
      from: S.point,
      traceStoreyId: S.id,
      tolerance: S.number('mm'),
    },
    ['storeyId', 'point'],
  ),
  run: (m, p) => {
    needStorey(m, p.storeyId);
    if (p.traceStoreyId) needStorey(m, p.traceStoreyId);
    const trace = p.traceStoreyId ? snapTrace(m, p.traceStoreyId) : null;
    const r = snapPoint(m, p.storeyId, p.point, {
      tolerance: p.tolerance ?? 50,
      from: p.from ?? null,
      trace,
    });
    const label = r.snap?.label ?? null;
    return { x: r1(r.point.x), y: r1(r.point.y), label, traced: !!r.snap?.traced, snapped: !!r.snap };
  },
});
