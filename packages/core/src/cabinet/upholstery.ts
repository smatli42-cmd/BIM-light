// Usazení čalounění na plochu dílce (STAV-calouneni 2): šablona leží zadní rovinou na desce, x podél plochy vpravo,
// z nahoru a y od desky ven. Pole stejné velikosti mají společnou síť, liší se jen umístěním.
import type { Vec3 } from '../covering/frame.ts';
import { typeTemplate } from '../item/template-for.ts';
import type { ItemFrame } from '../item/frame.ts';
import type { MeshPlacement } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import { fittedPart, fittedProblem, isPartType, type FittedPart, type PlacedPart } from './custom-part.ts';
import { FITTING_PREFIX, type CabinetFitting } from './fittings.ts';
import { boardBox, toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';
import { hardFace, upholsterySide } from './upholstery-side.ts';
import { FIELD_GAP, type UpholsterySide } from './upholstery-types.ts';

/** Směry plochy v soustavě skříně při pohledu zvenku: vpravo, nahoru, ven. */
interface Face {
  readonly right: Vec3;
  readonly up: Vec3;
  readonly out: Vec3;
}
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const FACES: Readonly<Record<UpholsterySide, Face>> = {
  front: { right: v(1, 0, 0), up: v(0, 0, 1), out: v(0, -1, 0) },
  back: { right: v(-1, 0, 0), up: v(0, 0, 1), out: v(0, 1, 0) },
  left: { right: v(0, -1, 0), up: v(0, 0, 1), out: v(-1, 0, 0) },
  right: { right: v(0, 1, 0), up: v(0, 0, 1), out: v(1, 0, 0) },
  top: { right: v(1, 0, 0), up: v(0, 1, 0), out: v(0, 0, 1) },
  bottom: { right: v(-1, 0, 0), up: v(0, 1, 0), out: v(0, 0, -1) },
};

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const add = (a: Vec3, b: Vec3, k: number): Vec3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });

/** Rozměr plochy a její levý spodní roh. */
function faceOf(k: LocalBox, side: UpholsterySide) {
  const f = FACES[side];
  const size = v(k.dx, k.dy, k.dz);
  const reach = (d: Vec3) => Math.abs(dot(d, size));
  const mid = v(k.x + k.dx / 2, k.y + k.dy / 2, k.z + k.dz / 2);
  const [w, h] = [reach(f.right), reach(f.up)];
  const corner = add(add(add(mid, f.out, reach(f.out) / 2), f.right, -w / 2), f.up, -h / 2);
  return { f, w, h, corner };
}

/** Pole plochy: levý spodní roh a společná velikost. */
export function upholsteryGrid(c: Cabinet, b: Board, x: CabinetFitting) {
  const side = upholsterySide(c, b, x.side);
  const { f, w, h, corner } = faceOf(boardBox(b), side);
  const i = { left: 0, right: 0, bottom: 0, top: 0, ...x.inset };
  const [cols, rows, gap] = [x.cols ?? 1, x.rows ?? 1, x.gap ?? FIELD_GAP];
  const size = {
    w: (w - i.left - i.right - (cols - 1) * gap) / cols,
    h: (h - i.bottom - i.top - (rows - 1) * gap) / rows,
  };
  const at = Array.from({ length: rows * cols }, (_, n) => {
    const [col, row] = [n % cols, Math.floor(n / cols)];
    return add(add(corner, f.right, i.left + col * (size.w + gap)), f.up, i.bottom + row * (size.h + gap));
  });
  return { side, face: f, size, at };
}

/** Vlastní míry kusu, které vzor má (po změně vzoru zůstanou jen společné). */
const ownParams = (m: Model, x: CabinetFitting) => {
  const type = x.typeId ? m.itemTypes[x.typeId] : undefined;
  const keys = new Set(type && typeTemplate(m, type).params.map((p) => p.key));
  return Object.fromEntries(Object.entries(x.params ?? {}).filter(([k]) => keys.has(k)));
};

/** Tvar jednoho pole; null = typ chybí nebo není čalounění. */
export function upholsteryShape(
  m: Model,
  x: CabinetFitting,
  size: { w: number; h: number },
): FittedPart | null {
  const want = {
    width: size.w,
    height: size.h,
    ...(x.thickness !== undefined && { depth: x.thickness }),
  };
  return fittedPart(m, x.typeId, 'upholstery', want, ownParams(m, x));
}

/** Umístění šablony na plochu: bod (x, y, z) šablony = vpravo, ven, nahoru od rohu pole. */
function placement(f: CabinetFrame, face: Face, at: Vec3): MeshPlacement {
  const turn = (q: Vec3): Vec3 => ({
    x: f.ex.x * q.x + f.ey.x * q.y,
    y: f.ex.y * q.x + f.ey.y * q.y,
    z: q.z,
  });
  const origin = { ...toPlan(f, at.x, at.y), z: f.z0 + at.z };
  const dir = (q: Vec3) => turn(add(add(add(v(0, 0, 0), face.right, q.x), face.out, q.y), face.up, q.z));
  return {
    key: [
      'up',
      origin.x,
      origin.y,
      origin.z,
      ...Object.values(dir(v(1, 0, 0))),
      ...Object.values(dir(v(0, 0, 1))),
    ].join(),
    point: (q) => add(origin, dir(q), 1),
    dir,
    mirror: true,
  };
}

/** Obálka pole v soustavě skříně. */
function boxOf(face: Face, at: Vec3, w: number, d: number, h: number): LocalBox {
  const end = add(add(add(at, face.right, w), face.out, d), face.up, h);
  const lo = (k: 'x' | 'y' | 'z') => Math.min(at[k], end[k]);
  const len = (k: 'x' | 'y' | 'z') => Math.abs(at[k] - end[k]);
  return { x: lo('x'), y: lo('y'), z: lo('z'), dx: len('x'), dy: len('y'), dz: len('z') };
}

/** Usazená pole čalounění; prázdné = chybí dílec nebo typ, nebo na pole nezbylo místo. */
export function upholsteryParts(m: Model, c: Cabinet, f: CabinetFrame, x: CabinetFitting): PlacedPart[] {
  const host = x.kind === 'upholstery' ? c.boards.find((b) => b.id === x.host) : undefined;
  if (!host) return [];
  const g = upholsteryGrid(c, host, x);
  const got = g.size.w > 0 && g.size.h > 0 ? upholsteryShape(m, x, g.size) : null;
  if (!got) return [];
  const { width, depth, height } = got.shape;
  // Míra, kterou tvar nepřevzal, je pevná – sedí na středu pole.
  const { takes } = got.template.part ?? {};
  const [dx, dz] = [takes?.width ? 0 : (g.size.w - width) / 2, takes?.height ? 0 : (g.size.h - height) / 2];
  return g.at.map((corner, i): PlacedPart => {
    const at = add(add(corner, g.face.right, dx), g.face.up, dz);
    const box = boxOf(g.face, at, width, depth, height);
    const frame: ItemFrame = {
      origin: toPlan(f, box.x + box.dx / 2, box.y + box.dy / 2),
      ...{ ex: f.ex, ey: f.ey, width, z0: f.z0 + box.z },
    };
    return {
      id: `${FITTING_PREFIX}${x.id}:${i}`,
      ...{ mount: 'upholstery', type: got.type, shape: got.shape, hostId: host.id, box, frame },
      place: placement(f, g.face, at),
    };
  });
}

const mm = (n: number) => String(Math.round(n));

/** Proč čalounění na desku nejde nebo ji nepokryje; null = v pořádku. */
export function upholsteryProblem(m: Model, c: Cabinet, x: CabinetFitting): string | null {
  const host = x.kind === 'upholstery' ? c.boards.find((b) => b.id === x.host) : undefined;
  if (!host || !isPartType(m, x.typeId ? m.itemTypes[x.typeId] : undefined, 'upholstery')) return null;
  if (hardFace(host)) return `Čalounění na dílci ${host.name} je na skle nebo zrcadle – odeber ho`;
  const { size } = upholsteryGrid(c, host, x);
  if (size.w <= 0 || size.h <= 0)
    return `Na čalounění dílce ${host.name} nezbylo místo – zmenši odsazení, spáru nebo počet polí`;
  const got = upholsteryShape(m, x, size);
  if (!got) return null;
  const why = fittedProblem(got);
  if (why) return why;
  const key = got.template.part?.takes.depth;
  if (x.thickness !== undefined && (!key || got.params[key] !== x.thickness))
    return `Čalounění ${got.type.name} nejde udělat s pěnou ${mm(x.thickness)} mm – ${
      key ? `šablona dovolí jen ${mm(Number(got.params[key]))} mm` : 'šablona nemá míru tloušťky'
    }`;
  // Převzatá míra musí vyjít; skutečný tvar smí být menší i větší (křídla přes hranu), pevná míra zůstane.
  const taken = (side: 'width' | 'height', want: number) => {
    const k = got.template.part?.takes[side];
    return k ? Number(got.params[k]) : want;
  };
  const [width, height] = [taken('width', size.w), taken('height', size.h)];
  if (Math.abs(width - size.w) <= 1 && Math.abs(height - size.h) <= 1) return null;
  return (
    `Čalounění ${got.type.name} má pole ${mm(width)} × ${mm(height)} mm, na dílci ${host.name} je pro něj ` +
    `${mm(size.w)} × ${mm(size.h)} mm – uprav počet polí, odsazení nebo rozsah měr šablony`
  );
}
