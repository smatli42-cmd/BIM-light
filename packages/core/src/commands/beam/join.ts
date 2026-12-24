// Spojit prvky a zakončit podle střechy (požadavek uživatele 2026-11-28; Revit „Oříznout / prodloužit do
// rohu“ a „k prvku“, Archicad Oříznout k prvku, tesařské programy – zakončení k rovině). Výsledek je vždy
// uložený vztah v zakončení konce (k prvku, ke střeše, pokos), takže konec sleduje druhý prvek i střechu.
import { beamAxis, beamEndPlane, elementPlanes } from '../../beam/geometry.ts';
import { closestOnLines, roofEdgePlanes, roofPlanePlanes } from '../../beam/roof-cut.ts';
import type { Beam, BeamEndCut } from '../../beam/types.ts';
import { add3, dot3, len3, mul3, sub3, type Plane } from '../../beam/vec3.ts';
import type { Vec3 } from '../../covering/frame.ts';
import { pointInPolygon } from '../../selection/pick.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { notCutAway } from './align.ts';
import { BEAM_IDS, beamOf, checkAxis, lockIfGenerated } from './shared.ts';

type End = 'start' | 'end';
const cutKey = (e: End) => (e === 'start' ? 'startCut' : 'endCut');

/** Vzdálenost k nejbližší rovině, kterou osa protne směrem ven z konce (−1 = žádná). */
function hit(m: Model, b: Beam, end: End, planes: readonly Plane[]): number {
  const ax = beamAxis(m, b);
  const p0 = end === 'start' ? ax.a : ax.b;
  const d = sub3(ax.b, ax.a);
  const out = mul3(d, (end === 'start' ? -1 : 1) / (len3(d) || 1));
  let best = Infinity;
  for (const pl of planes) {
    const dn = dot3(out, pl.n);
    if (Math.abs(dn) < 0.1) continue;
    best = Math.min(best, Math.abs(dot3(sub3(pl.p, p0), pl.n) / dn));
  }
  return best;
}

/** Střecha nad trámem: ta podlaží trámu, jejíž obrys obsahuje střed trámu (jinak první na podlaží). */
function roofFor(m: Model, b: Beam): string | null {
  const mid = { x: (b.start.x + b.end.x) / 2, y: (b.start.y + b.end.y) / 2 };
  const roofs = Object.values(m.elements).filter((e) => e.category === 'roof' && e.storeyId === b.storeyId);
  const inside = roofs.find((r) => r.category === 'roof' && pointInPolygon(mid, r.outline));
  return (inside ?? roofs[0])?.id ?? null;
}

const REACH = 2500;

export const beamCutToRoof = defineCommand<{ beamIds: string[]; roofId?: string }>({
  name: 'beam.cutToRoof',
  label: 'Zakončit podle střechy',
  description:
    'Zakončí konce vybraných trámů podle střechy (roofId, bez něj střecha nad trámem): konec u okapu řezem ' +
    'podle úhlu okapu střechy přes okapovou hranu (s přesahem), u štítu ke štítové hraně, u hřebene, nároží ' +
    'a úžlabí svislou rovinou hrany. Konec, který žádnou hranu do 2,5 m neprotne (sloupek), zůstane. Vztah ' +
    'trvá – změna sklonu, přesahu nebo úhlu okapu konec posune.',
  group: 'Krov',
  params: S.object({ beamIds: BEAM_IDS, roofId: S.id }, ['beamIds']),
  run(model, p) {
    const out = p.beamIds.map((id) => {
      const b = beamOf(model, id);
      const roofId = p.roofId ?? roofFor(model, b) ?? fail('invalid', 'Nad trámem není střecha');
      if (model.elements[roofId]?.category !== 'roof') fail('not-found', `Střecha ${roofId} neexistuje`);
      const planes = roofEdgePlanes(model, roofId);
      const cut: BeamEndCut = { kind: 'roof', roofId };
      const next = { ...b };
      for (const e of ['start', 'end'] as const) if (hit(model, b, e, planes) < REACH) next[cutKey(e)] = cut;
      return lockIfGenerated(notCutAway(model, next));
    });
    return { model: putElements(model, out) };
  },
});

/** Konec trámu bližší k cíli (podle vzdálenosti k jeho líci po ose). */
function nearerEnd(m: Model, b: Beam, planes: readonly Plane[]): End {
  return hit(m, b, 'start', planes) <= hit(m, b, 'end', planes) ? 'start' : 'end';
}

export const beamTrimToElement = defineCommand<{
  beamIds: string[];
  targetId: string;
  side?: 'near' | 'far';
}>({
  name: 'beam.trimToElement',
  label: 'Oříznout / prodloužit k prvku',
  description:
    'Bližší konec každého z trámů beamIds se prodlouží / zkrátí k líci prvku targetId: trámu (sloupek k vaznici, ' +
    'pásek ke sloupku, kleština ke krokvi), desky (sloupek ke stropu) nebo k rovině střechy (spodní líc krokví). ' +
    'side far = ke vzdálenějšímu líci trámu (prochází přes něj). Vztah se uloží – konec sleduje cílový prvek.',
  group: 'Krov',
  params: S.object(
    { beamIds: BEAM_IDS, targetId: S.id, side: S.enumOf(['near', 'far'], 'k bližšímu / vzdálenějšímu líci') },
    ['beamIds', 'targetId'],
  ),
  run(model, p) {
    const target = model.elements[p.targetId] ?? fail('not-found', `Prvek ${p.targetId} neexistuje`);
    const isRoof = target.category === 'roof';
    if (!isRoof && target.category !== 'beam' && target.category !== 'slab')
      fail('invalid', 'Cílem může být trám, deska nebo střecha');
    const planes = isRoof ? roofPlanePlanes(model, target.id) : elementPlanes(model, target.id);
    const out = p.beamIds.map((id) => {
      if (id === target.id) fail('invalid', 'Trám nejde oříznout sám k sobě');
      const b = beamOf(model, id);
      const cut: BeamEndCut = isRoof
        ? { kind: 'roofPlane', roofId: target.id }
        : { kind: 'element', elementId: target.id, ...(p.side === 'far' && { side: 'far' as const }) };
      const next = { ...b, [cutKey(nearerEnd(model, b, planes))]: cut };
      return lockIfGenerated(notCutAway(model, next));
    });
    return { model: putElements(model, out) };
  },
});

/** Konec trámu bližší k bodu a nový bod osy (z nad podlažím). */
function moveEnd(m: Model, b: Beam, q: Vec3): { end: End; beam: Beam } {
  const ax = beamAxis(m, b);
  const end: End = len3(sub3(ax.a, q)) <= len3(sub3(ax.b, q)) ? 'start' : 'end';
  const e = m.storeys[b.storeyId]?.elevation ?? 0;
  const r = (v: number) => Math.round(v * 10) / 10;
  const point = { x: r(q.x), y: r(q.y), z: r(q.z - e) };
  const beam = { ...b, [end]: point };
  checkAxis(beam.start, beam.end);
  return { end, beam };
}

export const beamJoinCorner = defineCommand<{ beamId: string; otherId: string; mode?: 'miter' | 'butt' }>({
  name: 'beam.joinCorner',
  label: 'Spojit do rohu',
  description:
    'Spojí dva trámy do rohu: bližší konce obou se prodlouží / zkrátí k nejbližším bodům os (mimoběžné osy) ' +
    'a zakončí. mode miter (výchozí) = pokos v ose úhlu, butt = tupý spoj: beamId se zakončí k líci otherId, ' +
    'otherId prochází až k vnějšímu líci beamId. Vztah se uloží (konce sledují druhý trám).',
  group: 'Krov',
  params: S.object({ beamId: S.id, otherId: S.id, mode: S.enumOf(['miter', 'butt'], 'pokos / tupý spoj') }, [
    'beamId',
    'otherId',
  ]),
  run(model, p) {
    if (p.beamId === p.otherId) fail('invalid', 'Vyber dva různé trámy');
    const [a, b] = [beamOf(model, p.beamId), beamOf(model, p.otherId)];
    const [pa, pb] = [beamAxis(model, a), beamAxis(model, b)];
    const [u, v] = [sub3(pa.b, pa.a), sub3(pb.b, pb.a)];
    const t = closestOnLines(pa.a, u, pb.a, v) ?? fail('invalid', 'Trámy jsou rovnoběžné – roh nemají');
    const ma = moveEnd(model, a, add3(pa.a, mul3(u, t.s)));
    const mb = moveEnd(model, b, add3(pb.a, mul3(v, t.t)));
    const butt = p.mode === 'butt';
    const cutA: BeamEndCut = butt ? { kind: 'element', elementId: b.id } : { kind: 'miter', elementId: b.id };
    const cutB: BeamEndCut = butt
      ? { kind: 'element', elementId: a.id, side: 'far' }
      : { kind: 'miter', elementId: a.id };
    const nextA = lockIfGenerated({ ...ma.beam, [cutKey(ma.end)]: cutA });
    const nextB = lockIfGenerated({ ...mb.beam, [cutKey(mb.end)]: cutB });
    const joined = putElements(model, [nextA, nextB]);
    [nextA, nextB].forEach((x) => notCutAway(joined, x));
    return { model: joined };
  },
});

/** Body, kde osa trámu protne rovinu řezu na začátku a na konci (pro dotaz beam.ends). */
export function beamEnds(m: Model, b: Beam) {
  const r = (v: number) => Math.round(v * 10) / 10;
  const e = m.storeys[b.storeyId]?.elevation ?? 0;
  return (['start', 'end'] as const).map((end) => {
    const pl = beamEndPlane(m, b, end);
    return {
      end,
      cut: b[cutKey(end)] ?? { kind: 'square' },
      point: { x: r(pl.p.x), y: r(pl.p.y), z: r(pl.p.z - e) },
    };
  });
}

/**
 * Jak spojit dva trámy klikem (nástroj Spojit, „automaticky“): roh, když se osy skoro protínají (nejbližší
 * body do součtu polovin průřezů) a obě místa leží u konců trámů (do 20 % délky); jinak se první trám
 * ořízne / prodlouží k líci druhého (sloupek pod vaznicí, pásek, kleština).
 */
export function joinKind(m: Model, a: Beam, b: Beam): 'corner' | 'trim' {
  const [pa, pb] = [beamAxis(m, a), beamAxis(m, b)];
  const [u, v] = [sub3(pa.b, pa.a), sub3(pb.b, pb.a)];
  const t = closestOnLines(pa.a, u, pb.a, v);
  if (!t) return 'trim';
  const gap = len3(sub3(add3(pa.a, mul3(u, t.s)), add3(pb.a, mul3(v, t.t))));
  const size = (x: Beam) => {
    const ty = m.beamTypes[x.typeId];
    return ty ? Math.max(ty.width, ty.height) / 2 : 50;
  };
  const nearEnd = (x: number) => x < 0.2 || x > 0.8;
  return gap <= size(a) + size(b) && nearEnd(t.s) && nearEnd(t.t) ? 'corner' : 'trim';
}
