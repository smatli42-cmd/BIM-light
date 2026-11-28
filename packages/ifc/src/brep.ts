// Obecné těleso v IFC (střechy S3): hranol mezi spodní a horní plochou se stejným počtem vrcholů
// (stěna pod střechou, rovina střechy) jako IfcFacetedBrep – horní a spodní plocha a boční čtyřúhelníky.
import { point3, type IfcContext } from './context.ts';
import { bool, type Raw } from './step.ts';

export interface BrepPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Spodní a horní plocha (proti směru hodin při pohledu shora, stejný počet vrcholů). */
export interface BrepPrism {
  readonly bottom: readonly BrepPoint[];
  readonly top: readonly BrepPoint[];
}

function face(c: IfcContext, pts: readonly Raw[]): Raw {
  const loop = c.w.add('IfcPolyLoop', [pts]);
  const bound = c.w.add('IfcFaceOuterBound', [loop, bool(true)]);
  return c.w.add('IfcFace', [[bound]]);
}

/** Uzavřené těleso hranolu (normály ven). */
export function facetedBrep(c: IfcContext, s: BrepPrism): Raw {
  const pt = (p: BrepPoint) => point3(c.w, p.x, p.y, p.z);
  const b = s.bottom.map(pt);
  const t = s.top.map(pt);
  const n = b.length;
  const faces = [face(c, t), face(c, [...b].reverse())];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push(face(c, [b[i] as Raw, b[j] as Raw, t[j] as Raw, t[i] as Raw]));
  }
  const shell = c.w.add('IfcClosedShell', [faces]);
  return c.w.add('IfcFacetedBrep', [shell]);
}
