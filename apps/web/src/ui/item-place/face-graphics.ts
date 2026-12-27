// Grafika na rozvinuté desce (atyp A6): obrysy kresby a obdélník výběru v soustavě plochy (u, v).
import {
  faceFrame,
  graphicCentre,
  boardFace,
  graphicLines,
  graphicSpace,
  toFace,
  type Board,
  type Cabinet,
  type Face,
  type GraphicFitting,
  type Model,
  type Vec2,
} from '@bim-light/core';

interface Own {
  readonly f: GraphicFitting;
  readonly b: Board;
}

export function graphicRings(m: Model, c: Cabinet, { f }: Own, face: Face): Vec2[][] {
  const fr = faceFrame(m, face.host, face.side);
  return fr ? graphicLines(m, c, f).map((r) => r.map((p) => toFace(fr, face.side, p))) : [];
}

/** Čtyři rohy grafiky na ploše (i natočené). */
export function graphicRing(m: Model, c: Cabinet, { f, b }: Own, face: Face): Vec2[] {
  const fr = faceFrame(m, face.host, face.side);
  if (!fr) return [];
  const [mid, at] = [graphicCentre(boardFace(b, f.side), f.graphic), graphicSpace(m, c, b, f.side)];
  const a = ((f.graphic.angle ?? 0) * Math.PI) / 180;
  const [w, h] = [f.graphic.width / 2, f.graphic.height / 2];
  const corner = (x: number, y: number) =>
    toFace(
      fr,
      face.side,
      at({ x: mid.x + x * Math.cos(a) - y * Math.sin(a), y: mid.y + x * Math.sin(a) + y * Math.cos(a) }),
    );
  return [corner(-w, -h), corner(w, -h), corner(w, h), corner(-w, h)];
}
