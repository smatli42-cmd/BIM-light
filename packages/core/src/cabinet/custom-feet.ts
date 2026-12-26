// Nohy z AI a podnož pod dnem skříně nebo lavice a nohy z AI u stolu (menu nábytku E7). Šablona nohy (uložení `leg`) se
// kreslí jako levá přední: x od vnějšího boku dovnitř, y od středu k přednímu kraji; ostatní nohy jsou její zrcadla.
// Převezme výšku pod dnem nebo pod desku stolu; pevnou výšku šablony skříň dorovná korpusem (cabinet.setUnderside).
import type { Id } from '../ids/index.ts';
import type { ItemFrame } from '../item/frame.ts';
import { itemPlacement } from '../item/mesh-place.ts';
import type { Model } from '../model/types.ts';
import { fittedPart, fittedProblem, placePart, type FittedPart, type PlacedPart } from './custom-part.ts';
import { FITTING_PREFIX, type CabinetFitting } from './fittings.ts';
import { boardBox, cabinetBox, toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import { profilePartSolidId } from './profile-part.ts';
import { tableTop } from './table.ts';
import type { Board, Cabinet } from './types.ts';
import { FEET_OFFSET, withFrontInset } from './under-inset.ts';

/** Výška nohou a podnože pod dnem, když ji neurčí šablona ani uživatel (mm). */
export const FEET_HEIGHT = 100;

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Obrys, ve kterém nohy stojí: dno i s boky korpusu, jiná deska sama. */
function footRoom(c: Cabinet, host: Board): LocalBox {
  const k = boardBox(host);
  if (host.gen !== 'bottom') return k;
  const all = cabinetBox(
    c,
    c.boards.filter((b) => b.role === 'carcass'),
  );
  return { ...k, x: all.x, y: all.y, dx: all.dx, dy: all.dy };
}

/** Nohou v řadě: 4 v rozích, 6 i uprostřed. */
const legCols = (x: CabinetFitting) => ((x.count ?? 4) > 4 ? 3 : 2);
/** Volné místo pro nohy: dno bez odstupů od předku, zad a boků (`inset`). */
function standRoom(x: CabinetFitting, k: LocalBox): LocalBox {
  const { left = FEET_OFFSET, right = FEET_OFFSET, bottom = FEET_OFFSET, top = FEET_OFFSET } = x.inset ?? {};
  const [dx, dy] = [Math.max(0, k.dx - left - right), Math.max(0, k.dy - bottom - top)];
  return { ...k, x: k.x + left, y: k.y + bottom, dx, dy };
}
const heightOf = (x: CabinetFitting) => x.height ?? FEET_HEIGHT;

/** Tvar nohy nebo podnože v místě pod dnem; dvě podnože na koncích si šířku nechají,
 * a když se vedle sebe nevejdou, dostanou každá třetinu dna. */
function feetShape(m: Model, x: CabinetFitting, k: LocalBox): FittedPart | null {
  const height = heightOf(x);
  if (x.kind === 'foot') return fittedPart(m, x.typeId, 'leg', { height });
  const { dx: width, dy: depth } = k;
  const fit = (own: object) => fittedPart(m, x.typeId, 'tableBase', { depth, height, ...own });
  if (x.count !== 2) return fit({ width });
  const two = fit({});
  return two && two.shape.width * 2 > width ? fit({ width: width / 3 }) : two;
}

/** Výška, kterou noha nebo podnož opravdu bude mít, když pod dnem má být `height`. */
export function feetHeight(m: Model, typeId: Id, kind: 'foot' | 'base', height: number): number {
  const got = fittedPart(m, typeId, kind === 'foot' ? 'leg' : 'tableBase', { height });
  return got ? r1(got.shape.height) : height;
}

/** Proč nohy nebo podnož pod dno nejdou; null = v pořádku. */
export function feetProblem(m: Model, c: Cabinet, x: CabinetFitting): string | null {
  const host = x.typeId && c.boards.find((b) => b.id === x.host);
  if (!host) return null;
  const k = standRoom(withFrontInset(c, x), footRoom(c, host));
  const got = feetShape(m, x, k);
  if (!got) return null;
  const why = fittedProblem(got);
  if (why) return why;
  const { width, depth, height } = got.shape;
  const name = `${x.kind === 'foot' ? 'Noha' : 'Podnož'} ${got.type.name}`;
  if (Math.abs(height - heightOf(x)) > 0.5)
    return `${name} je vysoká ${r1(height)} mm, pod dnem je místo ${heightOf(x)} mm – nastav výšku znovu`;
  const cols = x.kind === 'foot' ? legCols(x) : x.count === 2 ? 2 : 1;
  const rows = x.kind === 'foot' ? 2 : 1;
  return cols * width > k.dx + 1 || rows * depth > k.dy + 1
    ? `${name} (${Math.round(width)} × ${Math.round(depth)} mm) se pod dno nevejde – zmenši ji, počet nebo odsazení`
    : null;
}

interface LegAt {
  /** Střed nohy a spodek v soustavě skříně. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Zrcadlit: noha vpravo, noha vzadu. */
  readonly right: boolean;
  readonly rear: boolean;
  /** Natočení (°) v soustavě levé přední nohy. */
  readonly roll?: number;
}

/** Obdélník nohy w × d po natočení. */
export function legFootprint(w: number, d: number, roll = 0): { w: number; h: number } {
  const a = (roll * Math.PI) / 180;
  const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  return { w: r1(w * c + d * s), h: r1(w * s + d * c) };
}

/** Usadí nohu středem do bodu; pravé a zadní nohy zrcadlí. */
function placeLeg(
  f: CabinetFrame,
  p: Pick<PlacedPart, 'id' | 'mount' | 'type' | 'shape' | 'hostId'>,
  at: LegAt,
): PlacedPart {
  const { width, depth, height } = p.shape;
  const a = ((at.roll ?? 0) * Math.PI) / 180;
  const [sx, sy] = [at.right ? -1 : 1, at.rear ? 1 : -1];
  const dir = (x: number, y: number) => ({ x: f.ex.x * x + f.ey.x * y, y: f.ex.y * x + f.ey.y * y });
  const ey = { x: -Math.sin(a) * sx, y: Math.cos(a) * sy };
  const frame: ItemFrame = {
    origin: toPlan(f, at.x - (ey.x * depth) / 2, at.y - (ey.y * depth) / 2),
    ex: dir(Math.cos(a) * sx, Math.sin(a) * sy),
    ey: dir(ey.x, ey.y),
    width,
    z0: f.z0 + at.z,
  };
  const { w, h } = legFootprint(width, depth, at.roll);
  const box = { x: at.x - w / 2, y: at.y - h / 2, z: at.z, dx: w, dy: h, dz: height };
  return { ...p, frame, place: itemPlacement(frame), box };
}

/** Usazené nohy (vpředu a vzadu po dvou nebo třech) nebo podnože pod dnem. */
export function feetParts(m: Model, c: Cabinet, f: CabinetFrame, x: CabinetFitting): PlacedPart[] {
  const host = c.boards.find((b) => b.id === x.host);
  const k = host && standRoom(withFrontInset(c, x), footRoom(c, host));
  const got = k && feetShape(m, x, k);
  if (!host || !k || !got) return [];
  const { width: w, depth: d, height } = got.shape;
  const z = k.z - height;
  const part = (i: number, mount: 'leg' | 'tableBase') => ({
    ...{ id: `${FITTING_PREFIX}${x.id}:${i}`, mount, hostId: host.id, type: got.type, shape: got.shape },
  });
  if (x.kind === 'base') {
    const back = k.y + (k.dy + d) / 2;
    const xs = x.count === 2 ? [k.x, k.x + k.dx - w] : [k.x + (k.dx - w) / 2];
    return xs.map((left, i) => placePart(f, part(i, 'tableBase'), { x: left, back, z, mirrored: i > 0 }));
  }
  const cols = legCols(x);
  const [x0, x1] = [k.x + w / 2, k.x + k.dx - w / 2];
  const ys = [k.y + d / 2, k.y + k.dy - d / 2];
  const mid = k.x + k.dx / 2;
  return ys.flatMap((y, row) =>
    Array.from({ length: cols }, (_, i) => {
      const cx = x0 + ((x1 - x0) * i) / (cols - 1);
      const at = { x: cx, y, z, right: cx > mid + 1, rear: row === 1 };
      return placeLeg(f, part(row * cols + i, 'leg'), at);
    }),
  );
}

/** Nohy stolu s tvarem z AI: místo, výška a natočení z dráhy nohy (table-bars.ts). */
export function tableLegParts(m: Model, c: Cabinet, f: CabinetFrame): PlacedPart[] {
  const top = tableTop(c);
  return (c.profileParts ?? []).flatMap((p) => {
    const [a, b] = [p.path[0], p.path.at(-1)];
    if (!p.typeId || !a || !b || !c.table) return [];
    const got = fittedPart(m, p.typeId, 'leg', { height: b.z - a.z });
    if (!got) return [];
    const id = profilePartSolidId(p.id, 0);
    const part = placeLeg(
      f,
      { id, mount: 'leg', type: got.type, shape: got.shape, hostId: top?.id ?? '' },
      {
        ...{ x: a.x, y: a.y, z: a.z, roll: p.roll ?? 0 },
        ...{ right: a.x > c.table.width / 2 + 1, rear: a.y > c.table.depth / 2 + 1 },
      },
    );
    return [p.materialId ? { ...part, materialId: p.materialId } : part];
  });
}
