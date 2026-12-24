// Posunovač trámů krovu (S4a): posun i kopie o vektor 3D. Kopie prvku s vazbami (pravidla-interakce: přesun
// a kopie 7): zakončení k prvku / pokos se v cíli znovu připojí – ke kopii, kopíruje-li se prvek s ním, nebo
// k prvku, který je vůči kopii ve stejné poloze jako původní vůči originálu (kopie sloupku pod jinou
// vaznici); jinak se uvolní na kolmý řez. Vazba ke střeše a umístění pod krokvemi zůstane, leží-li kopie
// pod toutéž střechou; pozednice se přepojí na zeď pod kopií. Nic se nerozbije tiše: vazba buď sedí, nebo zmizí.
import { dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { placeHosts, turnedPlace, type PlaceTurn } from '../beam/carry.ts';
import { allBeams } from '../beam/queries.ts';
import type { Beam, BeamEndCut, BeamPoint } from '../beam/types.ts';
import { beamOf } from '../commands/beam/shared.ts';
import { movedBeams } from '../commands/beam/edit.ts';
import { hostAt } from '../opening/host-at.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { has, type CopyMaps, type Mover, type SelectionIds, type Vec3 } from './types.ts';

const TOL = 5;

/** Vzdálenost bodu od přímky osy trámu (v prostoru) a poloha po ose. */
function axisRel(b: Beam, p: BeamPoint) {
  const d = { x: b.end.x - b.start.x, y: b.end.y - b.start.y, z: b.end.z - b.start.z };
  const l = Math.hypot(d.x, d.y, d.z) || 1;
  const u = { x: d.x / l, y: d.y / l, z: d.z / l };
  const w = { x: p.x - b.start.x, y: p.y - b.start.y, z: p.z - b.start.z };
  const t = w.x * u.x + w.y * u.y + w.z * u.z;
  const off = { x: w.x - u.x * t, y: w.y - u.y * t, z: w.z - u.z * t };
  return { u, t, l, off };
}

/** Prvek v cíli ve stejném vztahu ke konci kopie jako `ref` ke konci originálu (rovnoběžný, stejný odstup). */
function counterpart(
  m: Model,
  ref: Beam,
  end0: BeamPoint,
  end1: BeamPoint,
  skip: ReadonlySet<Id>,
): Id | null {
  const r0 = axisRel(ref, end0);
  const list = [ref, ...allBeams(m).filter((b) => b.id !== ref.id)];
  for (const b of list) {
    // Nejdřív i původní prvek sám (kopie sloupku podél téže vaznice zůstane pod ní).
    if ((b.id !== ref.id && skip.has(b.id)) || b.storeyId !== ref.storeyId) continue;
    const r1 = axisRel(b, end1);
    const parallel = Math.abs(Math.abs(r1.u.x * r0.u.x + r1.u.y * r0.u.y + r1.u.z * r0.u.z) - 1) < 1e-4;
    const same = Math.hypot(r1.off.x - r0.off.x, r1.off.y - r0.off.y, r1.off.z - r0.off.z) < TOL;
    if (parallel && same && r1.t > -TOL && r1.t < r1.l + TOL) return b.id;
  }
  return null;
}

const insideRoof = (m: Model, roofId: Id, p: Vec2) => {
  const r = m.elements[roofId];
  return r?.category === 'roof' && pointInPolygon(p, r.outline);
};

export interface Relink {
  readonly m: Model;
  readonly map: Map<Id, Id>;
  readonly copied: ReadonlySet<Id>;
  /** Otočená nebo zrcadlená kopie: jak se převede umístění (bez něj je kopie jen posunutá). */
  readonly turn?: PlaceTurn;
}

function relinkCut(c: BeamEndCut | undefined, end0: BeamPoint, end1: BeamPoint, r: Relink) {
  if (!c) return undefined;
  if (c.kind === 'roof' || c.kind === 'roofPlane') {
    const roofId = r.map.get(c.roofId);
    return roofId ? { ...c, roofId } : insideRoof(r.m, c.roofId, end1) ? c : undefined;
  }
  if (c.kind !== 'element' && c.kind !== 'miter') return c;
  const mapped = r.map.get(c.elementId);
  if (mapped) return { ...c, elementId: mapped };
  const e = r.m.elements[c.elementId];
  if (e?.category === 'slab') return pointInPolygon(end1, e.outline) ? c : undefined;
  if (e?.category !== 'beam') return undefined;
  const id = counterpart(r.m, e, end0, end1, r.copied);
  return id ? { ...c, elementId: id } : undefined;
}

/** Pásek, kleština, výměna: hostitelé umístění = prvky, ke kterým se přepojila zakončení konců kopie. */
function relinkMember(orig: Beam, b: Beam, turn?: PlaceTurn): Beam {
  const [p0, s, e] = [orig.place, b.startCut, b.endCut];
  const p = p0 && turn ? turnedPlace(p0, turn) : p0;
  if (!p || s?.kind !== 'element' || e?.kind !== 'element') return b;
  if (p.kind === 'brace') return { ...b, place: { ...p, postId: s.elementId, purlinId: e.elementId } };
  if (p.kind === 'collar') return { ...b, place: { ...p, rafterIds: [s.elementId, e.elementId] } };
  if (p.kind !== 'trimmer') return b;
  const d = turn ? { x: 0, y: 0 } : { x: b.start.x - orig.start.x, y: b.start.y - orig.start.y };
  const at = { x: p.at.x + d.x, y: p.at.y + d.y };
  return { ...b, place: { ...p, rafterIds: [s.elementId, e.elementId], at } };
}

function relinkPlace(orig: Beam, b: Beam, r: Relink): Beam {
  const p = orig.place;
  if (!p) return b;
  if (p.kind === 'brace' || p.kind === 'collar' || p.kind === 'trimmer') return relinkMember(orig, b, r.turn);
  const mid = { x: (b.start.x + b.end.x) / 2, y: (b.start.y + b.end.y) / 2 };
  if (p.kind === 'underRoof') {
    const roofId = r.map.get(p.roofId);
    return roofId || insideRoof(r.m, p.roofId, mid)
      ? { ...b, place: { ...p, roofId: roofId ?? p.roofId } }
      : b;
  }
  const hit = hostAt(r.m, b.storeyId, mid, undefined, 400);
  const along =
    hit && Math.abs(dot(norm(sub(hit.wall.path.end, hit.wall.path.start)), norm(sub(b.end, b.start))));
  return hit && along && along > 0.999 ? { ...b, place: { ...p, wallId: hit.wall.id } } : b;
}

/** Kopie s přepojenými vazbami (zakončení konců, umístění). */
export function relinked(orig: Beam, copy: Beam, r: Relink): Beam {
  const { startCut: _s, endCut: _e, ...rest } = copy;
  const startCut = relinkCut(orig.startCut, orig.start, copy.start, r);
  const endCut = relinkCut(orig.endCut, orig.end, copy.end, r);
  const b: Beam = { ...rest, ...(startCut && { startCut }), ...(endCut && { endCut }) };
  return relinkPlace(orig, b, r);
}

/** Umístění trámu, jehož hostitelé jsou ve stejném výběru (posun celého domu, RD-82); jinak žádné. */
export function withPlace(was: Beam, b: Beam, sel: SelectionIds, turn: PlaceTurn): Beam {
  const goes = (id: Id) => has(sel.wallIds, id) || has(sel.roofIds, id) || has(sel.beamIds, id);
  return was.place && placeHosts(was.place).every(goes) ? { ...b, place: turnedPlace(was.place, turn) } : b;
}

/** Trám krovu, který jede se svou střechou (celý dům), není ruční úprava – generátor ho vede dál. */
export function withItsRoof(model: Model, b: Beam, sel: SelectionIds): boolean {
  const roofId = b.generator && model.roofFrames[b.generator.generatorId]?.roofId;
  return !!roofId && has(sel.roofIds, roofId);
}

export const beamMover: Mover = {
  key: 'beamIds',
  label: 'trámy',
  move(model, ids, v, _ctx, sel) {
    const beams = ids.map((id) => beamOf(model, id));
    const turn = { at: (p: Vec2) => ({ x: p.x + v.x, y: p.y + v.y }), dz: v.z, mirrored: false };
    const moved = movedBeams(beams, v).map((m, i): Beam => {
      const was = beams[i] as Beam;
      const b = withPlace(was, m, sel, turn);
      return was.generator && withItsRoof(model, was, sel) ? { ...b, generator: was.generator } : b;
    });
    return putElements(model, moved);
  },
  copy(model, ids, vs, ctx, maps: CopyMaps) {
    const beams = ids.map((id) => beamOf(model, id));
    const copies = vs.flatMap((v: Vec3, i) => {
      const out = movedBeams(beams, v, ctx.newId);
      out.forEach((c, k) => maps[i]?.set(ids[k] as Id, c.id));
      return out;
    });
    const placed = putElements(model, copies);
    const copied = new Set(ids);
    const fixed = vs.flatMap((_v, i) => {
      const r: Relink = { m: placed, map: maps[i] as Map<Id, Id>, copied };
      return beams.map((b, k) => relinked(b, copies[i * beams.length + k] as Beam, r));
    });
    return { model: putElements(model, fixed), created: fixed.map((b) => b.id) };
  },
  grips: (model, id) => {
    const b = beamOf(model, id);
    const mid = { x: (b.start.x + b.end.x) / 2, y: (b.start.y + b.end.y) / 2, z: (b.start.z + b.end.z) / 2 };
    return [b.start, b.end, mid];
  },
};
