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

/** Uzavřené konvexní těleso ze stěn (trám se zakončením konců); stěny se otočí normálou ven. */
export function convexBrep(c: IfcContext, faces: readonly (readonly BrepPoint[])[]): Raw {
  const all = faces.flat();
  const n = all.length || 1;
  const m = all.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n, z: s.z + p.z / n }), {
    x: 0,
    y: 0,
    z: 0,
  });
  const out = faces.map((f) => {
    const [a, b, d] = f as [BrepPoint, BrepPoint, BrepPoint];
    const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const v = { x: d.x - a.x, y: d.y - a.y, z: d.z - a.z };
    const nx = u.y * v.z - u.z * v.y;
    const ny = u.z * v.x - u.x * v.z;
    const nz = u.x * v.y - u.y * v.x;
    const ok = nx * (a.x - m.x) + ny * (a.y - m.y) + nz * (a.z - m.z) >= 0;
    return face(
      c,
      (ok ? f : [...f].reverse()).map((p) => point3(c.w, p.x, p.y, p.z)),
    );
  });
  return c.w.add('IfcFacetedBrep', [c.w.add('IfcClosedShell', [out])]);
}
