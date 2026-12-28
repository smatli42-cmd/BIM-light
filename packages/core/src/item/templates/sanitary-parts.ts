// Společné díly zařizovacích předmětů v jazyku šablon (navrh-3d-tvary T5): role, výpust, páková baterie, lahvový
// sifon, a tvary půdorysné značky. Rozměry jsou obvyklé (typická stojánková baterie, sifon ø 32), ne výrobek.
import { functionRing, type ContourFunctionKind } from '../../item-template/contour-functions.ts';
import type { Formula, PartDef } from '../../item-template/custom-types.ts';
import type { ParamDef } from '../../item-template/measures.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { SymbolArc, SymbolLine, SymbolLineRole } from '../types.ts';

export const CERAMIC = { key: 'body', label: 'keramika', material: 'sanitary-ceramic' } as const;
export const METAL = { key: 'metal', label: 'kov (baterie, výpust)', material: 'chrome' } as const;

/** Míra v mm. */
export const mmOf = (key: string, label: string, def: number, min: number, max: number): ParamDef => ({
  ...{ key, label, unit: 'mm', default: def, min, max },
});
export const yesNo = (key: string, label: string): ParamDef => ({ key, label, unit: 'ano/ne', default: 1 });
/** Připojení ve zdi (Z3): výška ventilů, jejich rozteč a výška odpadu. Těleso nemění, kreslí je výkres koupelny. */
export const supplyOf = (def: number) => mmOf('supply', 'Ventily nad podlahou', def, 50, 1500);
export const portGapOf = (def: number) => mmOf('portGap', 'Rozteč ventilů', def, 0, 300);
export const wasteOf = (def: number) => mmOf('waste', 'Odpad nad podlahou', def, 50, 900);
/** Osa odpadu nad podlahou – kreslí ji řez a pohled (item/drain-axis.ts). */
export const drainOf = (def: number, max: number) => mmOf('drain', 'Osa odpadu nad podlahou', def, 0, max);

type At = { readonly x: Formula; readonly y: Formula; readonly z: Formula };
type Profile = {
  readonly points: readonly (readonly [Formula, Formula])[];
  readonly bulges?: readonly number[];
};

/** Rotační díl kolem svislé (nebo jiné) osy. */
export const turned = (
  id: string,
  name: string,
  at: At,
  profile: Profile,
  axis: 'x' | 'y' | 'z' = 'z',
  segments = 32,
): PartDef => ({
  ...{ id, name, role: 'metal', shape: { kind: 'revolve', axis, segments, profile } },
  ...at,
});

/** Zátka výpusti ø 63 na dně (mírně vypouklá). */
export const waste = (at: At): PartDef =>
  turned('vypust', 'Výpust', at, {
    points: [
      [0, -2],
      [31, -2],
      [31, 2],
      [26, 5],
      [0, 7],
    ],
  });

/** Stojánková páková baterie: tělo ø 46, rameno 125 mm s perlátorem a páka. `when` = míra ano/ne. */
export function mixer(at: At, when: Formula): PartDef[] {
  const up = (dz: number): Formula => `${at.z} + ${dz}`;
  const spout: PartDef = {
    ...{ id: 'rameno', name: 'Rameno baterie', role: 'metal' },
    shape: {
      kind: 'tube',
      d: 22,
      bend: 16,
      segments: 20,
      path: [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 126, z: 8 },
        { x: 0, y: 128, z: -22 },
      ],
    },
    ...{ ...at, z: up(78) },
  };
  const lever: PartDef = {
    ...{ id: 'paka', name: 'Páka baterie', role: 'metal' },
    shape: {
      kind: 'loft',
      axis: 'y',
      segments: 32,
      rimFillet: 3,
      sections: [
        { at: -14, contour: { roundRect: [26, 9, 4] } },
        { at: 82, contour: { roundRect: [15, 7, 3] }, shift: [0, 12] },
      ],
    },
    ...{ ...at, z: up(128) },
  };
  const body = turned('baterie', 'Baterie', at, {
    points: [
      [0, 0],
      [27, 0],
      [27, 4],
      [23, 7],
      [23, 116],
      [21, 121],
      [21, 128],
      [14, 134],
      [0, 134],
    ],
  });
  return [body, spout, lever].map((p) => ({ ...p, when }));
}

/** Lahvový sifon ø 32 s odtokem do stěny ve výšce `drain`; `y` = osa výpusti od stěny, `top` = spodek keramiky. */
export function bottleTrap(x: Formula, y: Formula, top: Formula, when: Formula): PartDef[] {
  const pipe: PartDef = {
    ...{ id: 'odtok', name: 'Odtok sifonu', role: 'metal' },
    shape: {
      ...{ kind: 'tube', d: 32, segments: 20 },
      path: [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: `-(${y})`, z: 0 },
      ],
    },
    ...{ x, y, z: 'drain' },
  };
  const bottle = turned(
    'sifon',
    'Sifon',
    { x, y, z: 'drain' },
    {
      points: [
        [0, -75],
        [22, -75],
        [31, -66],
        [31, 28],
        [24, 34],
        [16, 34],
        [16, `${top} - drain + 1`],
        [0, `${top} - drain + 1`],
      ],
    },
  );
  const rose = turned(
    'ruzice',
    'Růžice',
    { x, y: 0, z: 'drain' },
    {
      points: [
        [0, 0],
        [36, 0],
        [36, 3],
        [20, 12],
        [0, 12],
      ],
    },
    'y',
  );
  return [bottle, pipe, rose].map((p) => ({ ...p, when }));
}

// --- Půdorysná značka ---

export const loop = (points: readonly Vec2[], role: SymbolLineRole = 'outline'): SymbolLine => ({
  points,
  closed: true,
  role,
});

export const circle = (x: number, y: number, r: number, role: SymbolLineRole = 'inner'): SymbolArc => ({
  kind: 'arc',
  center: { x, y },
  r,
  from: 0,
  to: 360,
  role,
});

/** Obrysová funkce posunutá do bodu x, y (stejná jako obrys tělesa – značka sedí na tvar); nejde = prázdná. */
export function shapeAt(
  kind: ContourFunctionKind,
  values: readonly number[],
  x: number,
  y: number,
  role: SymbolLineRole = 'inner',
): SymbolLine[] {
  const ring = functionRing(kind, values);
  return Array.isArray(ring)
    ? [
        loop(
          thin(ring).map((p) => ({ x: x + p.x, y: y + p.y })),
          role,
        ),
      ]
    : [];
}

/** Značka stačí s polovinou bodů oblouků (kratší data typu v Editoru 2D); body přímých stran zůstanou. */
const thin = (ring: readonly Vec2[]): readonly Vec2[] =>
  ring.length > 60 ? ring.filter((_, i) => i % 2 === 0) : ring;
