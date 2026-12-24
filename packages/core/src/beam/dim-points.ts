// Kóty k trámům v půdorysu (K3, zadání koordinátora 2026-11-29; Revit kótuje líce a osu nosníku): kóta
// odkazuje na trám a index hrany / bodu (odkaz obrysu `beam`), poloha se počítá vždy z modelu – posun trámu
// kótu posune (asociativita, základ 4), zamčená kóta posun odmítne (constraints/locks.ts).
// Body: 0–3 obdélník trámu v půdorysu (levý bok u začátku, levý bok u konce, pravý u konce, pravý u začátku;
// u svislého sloupku rohy průřezu), 4–5 konce osy (u sloupku střed). Hrany 0–3 = boky a čela, hrana 4 = osa.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { beamAxis, beamEndPlane, beamFrame, beamSection } from './geometry.ts';
import type { Beam } from './types.ts';

/** Počet hran (boky, čela, osa) a bodů (rohy, konce osy) kótovatelných u trámu. */
export const BEAM_DIM_EDGES = 5;
export const BEAM_DIM_POINTS = 6;

/** Rozsah průřezu kolem osy podle zarovnání (vlevo = kladně). */
function span(align: Beam['hAlign'] | Beam['vAlign'], size: number): [number, number] {
  if (align === 'left' || align === 'top') return [-size, 0];
  if (align === 'right' || align === 'bottom') return [0, size];
  return [-size / 2, size / 2];
}

export function beamDimPoints(model: Model, b: Beam): Vec2[] {
  const { width, height } = beamSection(model, b);
  const ax = beamAxis(model, b);
  const d = { x: ax.b.x - ax.a.x, y: ax.b.y - ax.a.y };
  const len = Math.hypot(d.x, d.y);
  if (len < 1) {
    // Svislý sloupek: rohy průřezu v jeho soustavě, tedy i s natočením (RD-84).
    const c = { x: ax.a.x, y: ax.a.y };
    const { left, up } = beamFrame(ax.a, ax.b, b.rotation);
    const [l0, l1] = span(b.hAlign, width);
    const [h0, h1] = span(b.vAlign, height);
    const at = (l: number, h: number) => ({
      x: c.x + left.x * l + up.x * h,
      y: c.y + left.y * l + up.y * h,
    });
    return [at(l0, h0), at(l1, h0), at(l1, h1), at(l0, h1), c, c];
  }
  const left = { x: -d.y / len, y: d.x / len };
  const end = (k: 'start' | 'end'): Vec2 => {
    const q = beamEndPlane(model, b, k).p;
    return { x: q.x, y: q.y };
  };
  const [s, e] = [end('start'), end('end')];
  const [r0, r1] = span(b.hAlign, width);
  const off = (p: Vec2, k: number) => ({ x: p.x + left.x * k, y: p.y + left.y * k });
  return [off(s, r1), off(e, r1), off(e, r0), off(s, r0), s, e];
}

/** Hrana kóty: 0–3 obrys, 4 = osa; null = hrana neexistuje (osa svislého sloupku). */
export function beamDimEdge(model: Model, b: Beam, edge: number): { start: Vec2; end: Vec2 } | null {
  const pts = beamDimPoints(model, b);
  const [a, c] = edge === 4 ? [pts[4], pts[5]] : [pts[edge], pts[(edge + 1) % 4]];
  if (!a || !c || Math.hypot(c.x - a.x, c.y - a.y) < 1) return null;
  return { start: a, end: c };
}
