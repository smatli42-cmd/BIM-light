// Konce šikmých čar jako cíle kóty v řezu (přání z praxe 2. 1. 2027; Revit Aligned Dimension mezi koncovými body, Archicad
// kóta podél šikminy): okap a hřeben každé vrstvy střechy, rohy šikmého trámu a konce vodorovného hřebene. Odkaz je
// `side: 'point'` bez dílce; `vertex` říká, který konec to je, takže jde s prvkem i se zrcadleným řezem (základ 4).
import { beamAxis, beamSolid } from '../beam/geometry.ts';
import { beamCut, beamProjection } from '../beam/section.ts';
import type { Beam } from '../beam/types.ts';
import { dot, norm, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { sectionMemo } from '../section/drawn-model.ts';
import { effectiveFrame, toFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { sectionElements } from '../section/visible.ts';
import { NEAR, SLOPED, type SectionLayerLine } from './line.ts';
import { roofLines } from './roof-lines.ts';
import type { SectionDimRef, SideRef } from './types.ts';

/** Konec na výkrese a směr šikminy zleva doprava; hřeben směr nemá (měří se vodorovně). */
export interface DimPoint {
  readonly ref: SideRef;
  readonly at: Vec2;
  readonly dir: Vec2 | null;
  readonly name: string;
  /** Čára, jejíž je to konec (jen střecha). */
  readonly line?: SectionLayerLine;
}

/** Odkaz na konec střechy: rovina × 64 + hranice vrstev shora (od 32 hřeben roviny), dvojnásobek + konec. */
const PLANE = 64;
const RIDGE = 32;

export const roofPointVertex = (plane: number, boundary: number, end: 0 | 1): number =>
  (plane * PLANE + boundary) * 2 + end;

/** Rozložený odkaz na konec střechy; hřeben hranici vrstev nemá. */
export function roofPointParts(vertex: number) {
  const row = Math.floor(vertex / 2);
  const k = row % PLANE;
  return {
    plane: Math.floor(row / PLANE),
    boundary: k < RIDGE ? k : null,
    slot: k,
    end: (vertex % 2) as 0 | 1,
  };
}

export const isPointRef = (r: SectionDimRef): r is SideRef & { readonly side: 'point' } =>
  r.kind === 'side' && r.side === 'point' && !r.boardId;

const pointRef = (elementId: string, vertex: number): SideRef => ({
  ...{ kind: 'side', elementId, side: 'point', vertex },
});

const dirOf = (a: Vec2, b: Vec2): Vec2 => norm({ x: b.x - a.x, y: b.y - a.y });

/** Spodní a horní konec každé šikmé hranice vrstev; 0 = níž (okap), 1 = výš (hřeben). */
function roofEnds(lines: readonly SectionLayerLine[]): DimPoint[] {
  const out = new Map<string, DimPoint>();
  for (const l of lines) {
    const steep = Math.abs((l.b.y - l.a.y) / (l.b.x - l.a.x)) > SLOPED;
    if (l.plane === undefined || l.boundary >= RIDGE || !steep) continue;
    const ends = l.a.y < l.b.y ? [l.a, l.b] : [l.b, l.a];
    ends.forEach((at, i) => {
      const end = i as 0 | 1;
      const vertex = roofPointVertex(l.plane ?? 0, l.boundary, end);
      const key = `${l.elementId}/${vertex}`;
      const was = out.get(key);
      if (was && (end ? was.at.y >= at.y : was.at.y <= at.y)) return;
      const name = end ? 'horní konec šikminy' : 'spodní konec šikminy';
      out.set(key, { ref: pointRef(l.elementId, vertex), at, dir: dirOf(l.a, l.b), name, line: l });
    });
  }
  return [...out.values()];
}

/** Je bod za rovinou svého úseku řezu a do hloubky pohledu? */
function inDepth(f: SectionFrame, p: Vec2): boolean {
  const { u, d } = toFrame(f, p);
  return f.parts.some((x) => u > x.u0 - 1 && u < x.u1 + 1 && d > x.d0 - 1 && d < x.d0 + f.depth + 1);
}

/** Vodorovné hřebeny rovnoběžné s výkresem: konce na horním líci krytiny. */
function ridgeEnds(m: Model, f: SectionFrame, roof: Roof): DimPoint[] {
  const geo = roofGeometry(m, roof);
  const top = roofLayerOffsets(roofLayers(m, roof)).at(-1) ?? 0;
  const slots = new Map<number, number>();
  return geo.lines.flatMap(({ kind, a, b, planes }): DimPoint[] => {
    const [p, q] = planes.map((e) => geo.planes.find((x) => x.edge === e)?.normal);
    const [plane] = planes;
    if (kind !== 'ridge' || !p || !q || plane === undefined) return [];
    const slot = slots.get(plane) ?? 0;
    slots.set(plane, slot + 1);
    const along = norm({ x: b.x - a.x, y: b.y - a.y });
    if (Math.abs(a.z - b.z) > 1 || Math.abs(dot(along, f.look)) > SLOPED) return [];
    // Roviny různého sklonu se na horním líci protnou jinde než ve vztažné čáře.
    const [r, t] = [top / p.z, Math.hypot(p.x, p.y) / p.z];
    const steep = t + Math.hypot(q.x, q.y) / q.z;
    const rise = r + (steep > 0 ? (t * (top / q.z - r)) / steep : 0);
    return [a, b].flatMap((at, end): DimPoint[] => {
      const ref = pointRef(roof.id, roofPointVertex(plane, RIDGE + slot, end as 0 | 1));
      const shown = inDepth(f, at);
      return shown
        ? [{ ref, at: { x: toFrame(f, at).u, y: at.z + rise }, dir: null, name: 'konec hřebene' }]
        : [];
    });
  });
}

/** Rohy šikmého trámu viděného z boku: 0–1 spodní hrana (začátek, konec osy), 2–3 horní. */
function beamEnds(m: Model, s: Section, f: SectionFrame, beam: Beam): DimPoint[] {
  const ax = beamAxis(m, beam);
  const flat = { x: ax.b.x - ax.a.x, y: ax.b.y - ax.a.y };
  const len = Math.hypot(flat.x, flat.y);
  if (len < 1 || Math.abs(dot(flat, f.look)) / len > SLOPED) return [];
  const on = (p: { x: number; y: number; z: number }): Vec2 => ({ x: toFrame(f, p).u, y: p.z });
  const t = dirOf(on(ax.a), on(ax.b));
  if (Math.abs(t.y / t.x) < SLOPED) return [];
  if (!beamCut(m, beam, f, s.range).length && !beamProjection(m, beam, f, s.range).length) return [];
  const pts = beamSolid(m, beam).faces.flat().map(on);
  // Kolmice nahoru, ať osa míří kamkoli.
  const n = t.x > 0 ? { x: -t.y, y: t.x } : { x: t.y, y: -t.x };
  const off = pts.map((p) => dot(p, n));
  const dir = t.x > 0 ? t : { x: -t.x, y: -t.y };
  return [Math.min(...off), Math.max(...off)].flatMap((side, row) => {
    const own = pts.filter((_, i) => Math.abs((off[i] ?? 0) - side) < NEAR);
    const sorted = [...own].sort((a, b) => dot(a, t) - dot(b, t));
    return [sorted[0], sorted.at(-1)].flatMap((at, end): DimPoint[] =>
      at ? [{ ref: pointRef(beam.id, row * 2 + end), at, dir, name: 'konec trámu' }] : [],
    );
  });
}

/** Konce šikmých čar, které řez nebo pohled kreslí. */
export const dimPoints = sectionMemo((given, s): readonly DimPoint[] => {
  const f = effectiveFrame(given.sectionPresets, s);
  if (f.turn !== undefined || s.piece) return [];
  const els = sectionElements(given, s);
  return [
    ...els.beams.flatMap(({ beam }) => beamEnds(els.model, s, f, beam)),
    ...els.roofs.flatMap(({ roof }) => ridgeEnds(els.model, f, roof)),
    ...roofEnds(roofLines(given, s)),
  ];
}, 'sectionContent');

/** Konec, na který odkaz míří; null = prvek ho v řezu nemá. */
export const pointOf = (m: Model, s: Section, r: SectionDimRef): DimPoint | null =>
  (isPointRef(r) &&
    dimPoints(m, s).find((p) => p.ref.elementId === r.elementId && p.ref.vertex === r.vertex)) ||
  null;
