// Skutečné tvary knihovního kování (pokyn uživatele 2026-12-26, STAV-nabytek-atyp „Skutečné tvary“): každý tvar
// se vejde do dosavadního obalu kování, takže poloha, tah, kóty ani náraz se nemění. Úchytky podle běžných
// výrobků: madlo = kulatá tyč na dvou nožkách, knoflík = krček a hlava, úchytková lišta = hliníkové L přes
// horní hranu čela, háček = destička a ohnutá pásovina, věšáková lišta = pás s háčky po 150 mm, kolečko
// = destička, otočná hlava, vidlice a kolo, nožka = talířek, dřík a příruba. Osy: x po čele, y dozadu, z nahoru.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { LocalBox } from './frame.ts';
import type { CabinetHandleKind } from './handle-type.ts';
import type { FittingKind } from './fittings.ts';
import { extrudeSection, lathe, type Loft, type ShapePart } from './shape-pieces.ts';
import { circle } from './shape-section.ts';

/** Hranol: obrys v rovině a jeho poloha na začátku a konci osy. */
const sweep = (ring: readonly Vec2[], a: number, b: number, to: (q: Vec2, t: number) => Vec3): Loft[] =>
  extrudeSection({ outer: ring, holes: [] }, (q, end) => to(q, end ? b : a));

const alongX = (q: Vec2, t: number): Vec3 => ({ x: t, y: q.x, z: q.y });
const alongY = (q: Vec2, t: number): Vec3 => ({ x: q.x, y: t, z: q.y });
const alongZ = (q: Vec2, t: number): Vec3 => ({ x: q.x, y: q.y, z: t });

const rectRing = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

/** Tyčové madlo: kulatá tyč podél delší strany obalu, dvě tenčí nožky k čelu v ose šroubů. */
function barHandle(k: LocalBox): Loft[] {
  const flat = k.dx > k.dz;
  const d = Math.min(k.dx, k.dz, k.dy);
  const len = Math.max(k.dx, k.dz);
  const [r, y] = [d / 2, k.y + d / 2];
  const end = Math.min(d, len / 4);
  const mid = flat ? k.z + k.dz / 2 : k.x + k.dx / 2;
  const rod = flat
    ? sweep(circle(y, mid, r), k.x, k.x + k.dx, alongX)
    : sweep(circle(mid, y, r), k.z, k.z + k.dz, alongZ);
  const from = flat ? k.x : k.z;
  const posts = [from + end, from + len - end].flatMap((c) =>
    sweep(flat ? circle(c, mid, r * 0.75) : circle(mid, c, r * 0.75), y, k.y + k.dy, alongY),
  );
  return [...rod, ...posts];
}

/** Dílky zaoblení hlavy knoflíku: 18° na dílek, takže na oblině není hrana. */
const DOME = 5;

/** Knoflík: rozšířený krček u čela a zaoblená hlava. */
function knob(k: LocalBox): Loft[] {
  const [cx, cz, r] = [k.x + k.dx / 2, k.z + k.dz / 2, Math.min(k.dx, k.dz) / 2];
  const d = k.dy;
  const at = (q: Vec2, out: number): Vec3 => ({ x: cx + q.x, y: k.y + d - out, z: cz + q.y });
  const f = Math.min(d * 0.22, r * 0.4);
  const dome = Array.from({ length: DOME + 1 }, (_, i): [number, number] => {
    const t = (Math.PI * i) / (2 * DOME);
    return [d - f + f * Math.sin(t), r - f + f * Math.cos(t)];
  });
  return [
    lathe([[0, r * 0.5], [d * 0.5, r * 0.38]], at), // prettier-ignore
    lathe([[d * 0.45, r * 0.5], [d * 0.6, r], ...dome], at), // prettier-ignore
  ];
}

/** Tloušťka hliníkového profilu úchytkové lišty (mm). */
const EDGE_T = 2.5;

/** Úchytková lišta: příruba po horní hraně čela a předsazený lem dolů, za který se bere. */
function edgeHandle(k: LocalBox, low: boolean): Loft[] {
  const t = Math.min(EDGE_T, k.dy / 3, k.dz / 3);
  const [y0, y1, z0, z1] = [k.y, k.y + k.dy, k.z, k.z + k.dz];
  const ring: Vec2[] = [
    { x: y0, y: z0 },
    { x: y0 + t, y: z0 },
    { x: y0 + t, y: z1 - t },
    { x: y1, y: z1 - t },
    { x: y1, y: z1 },
    { x: y0, y: z1 },
  ];
  const turned = low ? ring.map((q) => ({ x: q.x, y: z0 + z1 - q.y })).reverse() : ring;
  return sweep(turned, k.x, k.x + k.dx, alongX);
}

/** Úchytka z knihovny v obalu `k`; `low` = lišta na dolní hraně čela. */
export function handleParts(kind: CabinetHandleKind, k: LocalBox, low = false): ShapePart[] {
  if (kind === 'knob') return [{ part: 'knob', lofts: knob(k) }];
  if (kind === 'edge') return [{ part: 'edge', lofts: edgeHandle(k, low) }];
  return [{ part: 'bar', lofts: barHandle(k) }];
}

interface Hook {
  readonly w: number;
  /** Tloušťka pásoviny, dosah od podkladu a výšky špičky a paty nad spodkem. */
  readonly t: number;
  readonly out: number;
  readonly tip: number;
  readonly heel: number;
}

const ARC_STEPS = 10;

/** Ohnutá pásovina do J: pata na podkladu (líc `y`), půlkruh dole, špička vpředu. */
function hookArm(x: number, y: number, z: number, h: Hook): Loft[] {
  const [r, ri] = [h.out / 2, h.out / 2 - h.t];
  const zc = z + r;
  const at = (rad: number, i: number): Vec2 => {
    const a = (Math.PI * i) / ARC_STEPS;
    return { x: y - r + rad * Math.cos(a), y: zc - rad * Math.sin(a) };
  };
  const quads = Array.from({ length: ARC_STEPS }, (_, i) => [
    at(ri, i),
    at(r, i),
    at(r, i + 1),
    at(ri, i + 1),
  ]);
  const straight = [
    rectRing(y - h.t, zc, y, z + h.heel),
    rectRing(y - h.out, zc, y - h.out + h.t, z + h.tip),
  ];
  return [...quads, ...straight].flatMap((q) => sweep(q, x, x + h.w, alongX));
}

const PLATE_T = 3;

/** Háček: destička na desce a pásovina od ní dopředu. */
function hookParts(k: LocalBox): ShapePart[] {
  const face = k.y + k.dy;
  const plate = sweep(rectRing(face - PLATE_T, k.z, face, k.z + k.dz), k.x, k.x + k.dx, alongX);
  const h = { w: k.dx, t: 5, out: k.dy - PLATE_T, tip: k.dz * 0.68, heel: k.dz * 0.76 };
  return [
    { part: 'plate', lofts: plate },
    { part: 'hook', lofts: hookArm(k.x, face - PLATE_T, k.z, h) },
  ];
}

const STRIP_T = 6;
const RAIL_HOOK_W = 12;
/** Rozteč háčků věšákové lišty (mm) a nejmenší vzdálenost krajního od konce. */
const RAIL_PITCH = 150;
const RAIL_END = 40;

/** Věšáková lišta: pás na desce a háčky po 150 mm rozložené na střed. */
function hangerRailParts(k: LocalBox): ShapePart[] {
  const face = k.y + k.dy;
  const strip = sweep(rectRing(face - STRIP_T, k.z, face, k.z + k.dz), k.x, k.x + k.dx, alongX);
  const n = Math.max(1, Math.floor((k.dx - 2 * RAIL_END) / RAIL_PITCH) + 1);
  const hookW = Math.min(RAIL_HOOK_W, k.dx);
  const first = k.x + (k.dx - (n - 1) * RAIL_PITCH - hookW) / 2;
  const h = { w: hookW, t: 4, out: k.dy - STRIP_T, tip: k.dz * 0.6, heel: k.dz * 0.75 };
  const hooks = Array.from({ length: n }, (_, i) => ({
    part: 'hook',
    lofts: hookArm(first + i * RAIL_PITCH, face - STRIP_T, k.z + 2, h),
  }));
  return [{ part: 'strip', lofts: strip }, ...hooks];
}

/** Stavěcí nožka: talířek na podlaze, dřík a příruba pod dnem. */
function footParts(k: LocalBox): ShapePart[] {
  const [cx, cy, r, h] = [k.x + k.dx / 2, k.y + k.dy / 2, Math.min(k.dx, k.dy) / 2, k.dz];
  const at = (q: Vec2, up: number): Vec3 => ({ x: cx + q.x, y: cy + q.y, z: k.z + up });
  const flange = Math.min(4, h / 5);
  const lofts = [
    lathe([[0, r * 0.92], [h * 0.03, r], [h * 0.08, r], [h * 0.14, r * 0.6]], at), // prettier-ignore
    lathe([[h * 0.12, r * 0.6], [h - flange, r * 0.6]], at), // prettier-ignore
    lathe([[h - flange, r], [h, r]], at), // prettier-ignore
  ];
  return [{ part: 'foot', lofts }];
}

/** Kolo Ø 50 u výšky 75 (vyšší kolečko má jen delší čep, obal je pevný), šířka kola a plech vidlice (mm). */
const WHEEL = { ratio: 2 / 3, w: 20, fork: 3 };

/** Otočné kolečko pod destičkou `plate`; `low` = obal kola a vidlice až na podlahu. */
function casterParts(plate: LocalBox, low: LocalBox): ShapePart[] {
  const [cx, cy] = [plate.x + plate.dx / 2, plate.y + plate.dy / 2];
  const z0 = low.z;
  const h = plate.z + plate.dz - z0;
  const fork = Math.min(WHEEL.fork, h * 0.04);
  const under = plate.z - h * 0.08 - fork;
  const r = Math.min(h * WHEEL.ratio, low.dy, (under - z0) * 0.95) / 2;
  const crown = Math.min(under, z0 + 2 * r + 12);
  const neck = crown + fork;
  const [hub, side] = [z0 + r, WHEEL.w / 2 + 1];
  const top = Math.min(15, plate.dy / 2);
  const cheek: Vec2[] = [
    { x: cy - r * 0.28, y: hub - r * 0.28 },
    { x: cy + r * 0.28, y: hub - r * 0.28 },
    { x: cy + top, y: crown },
    { x: cy - top, y: crown },
  ];
  const out = side + WHEEL.fork;
  const wheel = lathe(
    [[-WHEEL.w / 2, r * 0.88], [-WHEEL.w / 2 + 3, r], [WHEEL.w / 2 - 3, r], [WHEEL.w / 2, r * 0.88]], // prettier-ignore
    (q, a) => ({ x: cx + a, y: cy + q.x, z: hub + q.y }),
  );
  const { x, y, z, dx, dy, dz } = plate;
  return [
    {
      part: 'plate',
      lofts: [
        ...sweep(rectRing(x, y, x + dx, y + dy), z, z + dz, alongZ),
        ...sweep(circle(cx, cy, 16), neck, z, alongZ),
      ],
    },
    {
      part: 'fork',
      lofts: [
        ...sweep(rectRing(cx - out, cy - top, cx + out, cy + top), crown, neck, alongZ),
        ...sweep(cheek, cx - out, cx - side, alongX),
        ...sweep(cheek, cx + side, cx + out, alongX),
      ],
    },
    { part: 'wheel', lofts: [wheel] },
  ];
}

/** Kování na dílci s vlastním tvarem; ostatní (konzole, trn, úchyt zrcadla) zůstává z kvádrů = null. */
export function fittingParts3d(kind: FittingKind, boxes: readonly LocalBox[]): ShapePart[] | null {
  const [k, second] = boxes;
  if (!k) return null;
  if (kind === 'hook') return hookParts(k);
  if (kind === 'hangerRail') return hangerRailParts(k);
  if (kind === 'foot') return footParts(k);
  return kind === 'caster' && second ? casterParts(k, second) : null;
}
