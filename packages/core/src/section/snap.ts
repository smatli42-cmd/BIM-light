// Přichytávání v okně řezu (hlášení uživatele 2026-11-28, základ 20 – stejná pravidla jako v půdorysu):
// rohy a středy hran proříznutých prvků (stěny, desky, vrstvy skladby střechy – horní a spodní líc, líc nosné
// vrstvy, okap, hřeben – a průřezy trámů), hrany a pohledové hrany trámů a předmětů za řezem, úrovně podlaží. Se Shiftem
// jen vodorovně / svisle od předchozího bodu a průsečík této čáry s hranou. Jen výpočet (u, z).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { beamCut, beamProjection } from '../beam/section.ts';
import { roofCut } from '../roof/section.ts';
import { slabCut, wallCut } from './cut.ts';
import { beamAxis } from '../beam/geometry.ts';
import { effectiveFrame, toFrame } from './frame.ts';
import type { Section } from './types.ts';
import { sectionElements } from './visible.ts';
import { itemSectionCut, itemSectionProjection, sectionItems } from '../item/section.ts';

export interface SectionSnapEdge {
  readonly a: Vec2;
  readonly b: Vec2;
  /** Co hrana je (materiál vrstvy, „trám“, název podlaží). */
  readonly label: string;
  readonly ownerId: string;
  /** Hrana nosné vrstvy (spodní líc krokví) – při stejné vzdálenosti má přednost. */
  readonly core?: boolean;
  /** Osa trámu promítnutá na výkres (K3): konce „konec osy“, bod na ní „osa trámu“. */
  readonly axis?: boolean;
}

export interface SectionSnapResult {
  readonly point: Vec2;
  /** Popis u značky: „roh – Krokve…“, „hrana – …“, „střed hrany“, „1.NP“; '' = bez přichycení. */
  readonly label: string;
  readonly snapped: boolean;
}

const BIG = 1e6;

function ringEdges(
  rings: readonly (readonly Vec2[])[],
  label: string,
  ownerId: string,
  core = false,
): SectionSnapEdge[] {
  return rings.flatMap((r) =>
    r.map((a, i) => ({ a, b: r[(i + 1) % r.length] as Vec2, label, ownerId, core })),
  );
}

/** Řezané a promítnuté hrany předmětů (P2 – kóty na nábytek v pohledu a řezu), popis = název typu. */
function itemEdges(m: Model, s: Section, f: ReturnType<typeof effectiveFrame>): SectionSnapEdge[] {
  return sectionItems(m, s).flatMap(({ it }) => {
    const label = m.itemTypes[it.typeId]?.name ?? 'předmět';
    const cut = s.kind === 'section' ? itemSectionCut(m, it, f, s) : [];
    return [
      ...cut.flatMap((p) =>
        ringEdges(
          p.shapes.flatMap((sh) => [sh.outer, ...sh.holes]),
          label,
          it.id,
        ),
      ),
      ...itemSectionProjection(m, it, f, s).flatMap((p) =>
        ringEdges(
          p.shapes.map((sh) => sh.outer),
          label,
          it.id,
        ),
      ),
    ];
  });
}

const cache = new WeakMap<Model, Map<string, SectionSnapEdge[]>>();

/** Hrany řezu pro přichytávání (mezipaměť podle modelu a řezu). */
export function sectionSnapEdges(model: Model, s: Section): SectionSnapEdge[] {
  const byId = cache.get(model) ?? new Map<string, SectionSnapEdge[]>();
  cache.set(model, byId);
  const hit = byId.get(s.id);
  if (hit) return hit;
  const f = effectiveFrame(model.sectionPresets, s);
  const els = sectionElements(model, s);
  const m = els.model;
  const mat = (id: string) => model.materials[id]?.name ?? '';
  const pieces = [
    ...els.walls.flatMap(({ wall }) => wallCut(m, wall, f, s.range)),
    ...els.slabs.flatMap(({ slab }) => slabCut(m, slab, f, s.range)),
    ...els.roofs.flatMap(({ roof }) => roofCut(m, roof, f, s.range)),
    ...els.beams.flatMap(({ beam }) => beamCut(m, beam, f, s.range)),
  ];
  const cut = pieces.flatMap((p) =>
    ringEdges(
      p.shapes.flatMap((sh) => [sh.outer, ...sh.holes]),
      p.core ? `${mat(p.materialId)} (nosná vrstva)` : mat(p.materialId),
      p.elementId,
      p.core,
    ),
  );
  const seen = els.beams.flatMap(({ beam }) =>
    beamProjection(m, beam, f, s.range).flatMap((p) =>
      ringEdges(
        p.shapes.map((sh) => sh.outer),
        'trám',
        beam.id,
      ),
    ),
  );
  const axes = els.beams.flatMap(({ beam }) => {
    const ax = beamAxis(m, beam);
    const [a, b] = [ax.a, ax.b].map((q) => ({ x: toFrame(f, q).u, y: q.z })) as [Vec2, Vec2];
    return [{ a, b, label: 'osa trámu', ownerId: beam.id, axis: true }];
  });
  const levels = Object.values(model.storeys).map((st) => ({
    a: { x: -BIG, y: st.elevation },
    b: { x: BIG, y: st.elevation },
    label: st.name,
    ownerId: st.id,
  }));
  const out = [...cut, ...seen, ...itemEdges(m, s, f), ...axes, ...levels];
  byId.set(s.id, out);
  return out;
}

const dist = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y);

function foot(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** Průsečík vodorovné / svislé čáry přes `from` s hranou (nejbližší k p). */
function orthoHit(edges: readonly SectionSnapEdge[], from: Vec2, p: Vec2, horizontal: boolean, tol: number) {
  let best: SectionSnapResult | null = null;
  for (const e of edges) {
    const [a0, a1, b0, b1] = horizontal ? [e.a.y, e.b.y, e.a.x, e.b.x] : [e.a.x, e.b.x, e.a.y, e.b.y];
    const c = horizontal ? from.y : from.x;
    if ((a0 - c) * (a1 - c) > 0 || a0 === a1) continue;
    const t = (c - a0) / (a1 - a0);
    const q = horizontal ? { x: b0 + (b1 - b0) * t, y: c } : { x: c, y: b0 + (b1 - b0) * t };
    if (dist(q, p) <= tol && (!best || dist(q, p) < dist(best.point, p)))
      best = { point: q, label: `průsečík – ${e.label}`, snapped: true };
  }
  return best;
}

/**
 * Přichytí bod výkresu řezu: roh (konec hrany), střed hrany, bod na hraně, úroveň podlaží; `ortho` = jen
 * vodorovně / svisle od `from` (a průsečík s hranou). Bez přichycení vrátí bod sám.
 */
export function resolveSectionSnap(
  edges: readonly SectionSnapEdge[],
  p: Vec2,
  tol: number,
  o: { from?: Vec2 | null; ortho?: boolean; exclude?: string; angleStep?: number } = {},
): SectionSnapResult {
  const es = o.exclude ? edges.filter((e) => e.ownerId !== o.exclude) : edges;
  if (o.ortho && o.from) {
    const horizontal = Math.abs(p.x - o.from.x) >= Math.abs(p.y - o.from.y);
    const q = horizontal ? { x: p.x, y: o.from.y } : { x: o.from.x, y: p.y };
    return orthoHit(es, o.from, q, horizontal, tol) ?? { point: q, label: '', snapped: false };
  }
  let best: { q: Vec2; label: string; d: number; rank: number; core: boolean } | null = null;
  const take = (q: Vec2, label: string, rank: number, core = false) => {
    const d = dist(q, p);
    if (d > tol) return;
    const b = best as { d: number; rank: number; core: boolean } | null;
    const tie = !!b && rank === b.rank && Math.abs(d - b.d) < 0.5;
    if (!b || rank < b.rank || (tie ? core && !b.core : rank === b.rank && d < b.d))
      best = { q, label, d, rank, core };
  };
  for (const e of es) {
    const c = !!e.core;
    const finite = Math.abs(e.a.x) < BIG;
    const point = dist(e.a, e.b) < 1;
    if (e.axis) {
      for (const q of point ? [e.a] : [e.a, e.b]) take(q, point ? 'osa trámu' : 'konec osy', 0);
      if (!point) take(foot(p, e.a, e.b), 'osa trámu', 2);
      continue;
    }
    if (finite) take(e.a, `roh – ${e.label}`, 0, c);
    if (finite) take({ x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 }, 'střed hrany', 1, c);
    take(foot(p, e.a, e.b), finite ? `hrana – ${e.label}` : `úroveň ${e.label}`, 2, c);
  }
  for (const x of crossings(es, p, tol)) take(x.q, x.label, 0);
  const b = best as { q: Vec2; label: string } | null;
  if (b) return { point: b.q, label: b.label, snapped: true };
  return (o.from && o.angleStep && polar(p, o.from, o.angleStep)) || { point: p, label: '', snapped: false };
}

/** Průsečík dvou úseček (bez rovnoběžných), nebo null. */
function segCross(e: SectionSnapEdge, g: SectionSnapEdge): Vec2 | null {
  const [r, q] = [
    { x: e.b.x - e.a.x, y: e.b.y - e.a.y },
    { x: g.b.x - g.a.x, y: g.b.y - g.a.y },
  ];
  const den = r.x * q.y - r.y * q.x;
  if (Math.abs(den) < 1e-9 * Math.hypot(r.x, r.y) * Math.hypot(q.x, q.y)) return null;
  const w = { x: g.a.x - e.a.x, y: g.a.y - e.a.y };
  const t = (w.x * q.y - w.y * q.x) / den;
  const u = (w.x * r.y - w.y * r.x) / den;
  const ok = (v: number) => v >= -1e-6 && v <= 1 + 1e-6;
  return ok(t) && ok(u) ? { x: e.a.x + r.x * t, y: e.a.y + r.y * t } : null;
}

/** Průsečíky dvou hran (i os trámů a úrovní) v dosahu kurzoru (K3; Archicad / Revit „průsečík“). */
function crossings(edges: readonly SectionSnapEdge[], p: Vec2, tol: number) {
  const near = edges.filter((e) => dist(foot(p, e.a, e.b), p) <= tol && dist(e.a, e.b) >= 1);
  const out: { q: Vec2; label: string }[] = [];
  near.forEach((e, i) => {
    for (const g of near.slice(i + 1)) {
      if (e.ownerId === g.ownerId && !e.axis && !g.axis) continue;
      const q = segCross(e, g);
      if (!q || dist(q, p) > tol) continue;
      out.push({ q, label: e.axis && g.axis ? 'průsečík os' : `průsečík – ${e.label} × ${g.label}` });
    }
  });
  return out;
}

/** Polární sledování v řezu (přesun a kopie 1): směr od základního bodu po krocích, dosah 4°. */
function polar(p: Vec2, from: Vec2, stepDeg: number): SectionSnapResult | null {
  const dx = p.x - from.x;
  const dy = p.y - from.y;
  const l = Math.hypot(dx, dy);
  if (l < 1e-6) return null;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const k = Math.round(deg / stepDeg) * stepDeg;
  if (Math.abs(deg - k) > 4) return null;
  const a = (k * Math.PI) / 180;
  const len = Math.round(l / 10) * 10;
  const label =
    k % 180 === 0
      ? 'vodorovně'
      : k % 90 === 0
        ? 'svisle'
        : `${Math.abs(k) % 180 > 90 ? 180 - (Math.abs(k) % 180) : Math.abs(k) % 180}°`;
  return { point: { x: from.x + Math.cos(a) * len, y: from.y + Math.sin(a) * len }, label, snapped: false };
}
