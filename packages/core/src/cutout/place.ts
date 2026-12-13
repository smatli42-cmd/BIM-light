// Poloha výřezu od hran hostitele (připomínka uživatele 2026-12-13 / 2, po vzoru Revitu a Archicadu): výřez se
// neumisťuje středem, ale odstupem od přední a boční hrany desky nebo od osy skříňky. Soustava výřezu v desce
// = soustava skříňky pod jeho středem (x doprava po čele, y dozadu), v dílci rovina dílce (x po délce, y po
// šířce / výšce). Odstupy se měří paprskem od hrany výřezu k nejbližší hraně hostitele.
import { cabinetBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { worktopCabinets, worktopGeometry } from '../worktop/geometry.ts';
import { cutoutPolygon } from './outline.ts';
import type { Cutout } from './types.ts';

/** Hostitel výřezu: pracovní deska, nebo dílec skříně. */
export interface CutoutHostRef {
  readonly worktopId?: Id;
  readonly cabinetId?: Id;
  readonly boardId?: string;
}

export type CutoutSide = 'front' | 'back' | 'left' | 'right';
export const CUTOUT_SIDES: readonly CutoutSide[] = ['front', 'back', 'left', 'right'];

/** Odstup hrany výřezu od hrany hostitele: úsečka from (výřez) → to (hostitel) v souřadnicích hostitele. */
export interface CutoutGap {
  readonly side: CutoutSide | 'axis';
  readonly from: Vec2;
  readonly to: Vec2;
  readonly value: number;
  /** Jednotkový směr od výřezu k hraně (i při nulovém odstupu). */
  readonly dir: Vec2;
}

const PLANE: CabinetFrame = { origin: { x: 0, y: 0 }, ex: { x: 1, y: 0 }, ey: { x: 0, y: 1 }, z0: 0 };

function hostCabinets(m: Model, h: CutoutHostRef): Cabinet[] {
  const w = h.worktopId ? m.worktops?.[h.worktopId] : undefined;
  return w ? worktopCabinets(m, w) : [];
}

/** Skříňka desky pod bodem (nebo nejbližší). */
function cabinetUnder(m: Model, cabs: readonly Cabinet[], p: Vec2): Cabinet | null {
  let best: { c: Cabinet; d: number } | null = null;
  for (const c of cabs) {
    const k = cabinetBox(c);
    const l = toLocal(cabinetFrame(m, c), p);
    const dx = Math.max(k.x - l.x, 0, l.x - (k.x + k.dx));
    const dy = Math.max(k.y - l.y, 0, l.y - (k.y + k.dy));
    const d = Math.hypot(dx, dy);
    if (!best || d < best.d) best = { c, d };
  }
  return best?.c ?? null;
}

/** Soustava výřezu: deska = skříňka pod středem výřezu, dílec = rovina dílce. */
export function cutoutFrame(m: Model, h: CutoutHostRef, at: Vec2): CabinetFrame {
  if (!h.worktopId) return PLANE;
  const c = cabinetUnder(m, hostCabinets(m, h), at);
  return c ? cabinetFrame(m, c) : PLANE;
}

/** Obrysy hostitele (vnější kruhy) v jeho souřadnicích. */
function hostRings(m: Model, h: CutoutHostRef): Vec2[][] {
  if (h.worktopId) {
    const w = m.worktops?.[h.worktopId];
    const g = w && worktopGeometry(m, w);
    return g ? g.outline.map((o) => [...o.outer]) : [];
  }
  const b = m.cabinets?.[h.cabinetId ?? '']?.boards.find((x) => x.id === h.boardId);
  if (!b) return [];
  return [
    [
      { x: 0, y: 0 },
      { x: b.length, y: 0 },
      { x: b.length, y: b.width },
      { x: 0, y: b.width },
    ],
  ];
}

/** Vzdálenost od bodu `p` ve směru `d` k nejbližší hraně kruhů (null = nic). */
function rayHit(rings: readonly Vec2[][], p: Vec2, d: Vec2): number | null {
  let best: number | null = null;
  for (const ring of rings)
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length] as Vec2;
      const e = { x: b.x - a.x, y: b.y - a.y };
      const den = d.x * e.y - d.y * e.x;
      if (Math.abs(den) < 1e-9) return;
      const w = { x: a.x - p.x, y: a.y - p.y };
      const t = (w.x * e.y - w.y * e.x) / den;
      const u = (w.x * d.y - w.y * d.x) / den;
      if (t > -1e-6 && u >= -1e-9 && u <= 1 + 1e-9 && (best === null || t < best)) best = Math.max(0, t);
    });
  return best;
}

/** Obálka výřezu v soustavě `f`. */
export function cutoutBounds(f: CabinetFrame, c: Cutout) {
  const pts = cutoutPolygon(c).map((p) => toLocal(f, p));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Odstupy výřezu od hran hostitele (přední, zadní, levá, pravá) a od osy skříňky pod ním (deska). */
export function cutoutGaps(m: Model, h: CutoutHostRef, c: Cutout): CutoutGap[] {
  const f = cutoutFrame(m, h, c);
  const k = cutoutBounds(f, c);
  const rings = hostRings(m, h);
  const [mx, my] = [(k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2];
  const rays: [CutoutSide, number, number, number, number][] = [
    ['front', mx, k.y0, 0, -1],
    ['back', mx, k.y1, 0, 1],
    ['left', k.x0, my, -1, 0],
    ['right', k.x1, my, 1, 0],
  ];
  const out: CutoutGap[] = [];
  for (const [side, x, y, dx, dy] of rays) {
    const from = toPlan(f, x, y);
    const dir = { x: f.ex.x * dx + f.ey.x * dy, y: f.ex.y * dx + f.ey.y * dy };
    const t = rayHit(rings, from, dir);
    if (t !== null)
      out.push({ side, from, to: { x: from.x + dir.x * t, y: from.y + dir.y * t }, value: r1(t), dir });
  }
  const cab = h.worktopId ? cabinetUnder(m, hostCabinets(m, h), c) : null;
  if (cab) {
    const kb = cabinetBox(cab);
    const ax = toLocal(f, toPlan(cabinetFrame(m, cab), kb.x + kb.dx / 2, 0)).x;
    const from = toPlan(f, mx, my);
    out.push({ side: 'axis', from, to: toPlan(f, ax, my), value: r1(mx - ax), dir: f.ex });
  }
  return out;
}

/** Posun výřezu v jeho soustavě (doprava, dozadu) jako vektor v souřadnicích hostitele. */
export function cutoutShift(m: Model, h: CutoutHostRef, c: Cutout, right: number, back: number): Vec2 {
  const f = cutoutFrame(m, h, c);
  return { x: f.ex.x * right + f.ey.x * back, y: f.ex.y * right + f.ey.y * back };
}
