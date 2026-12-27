// Co by klik na desku udělal: příkaz z registru, náhled tělesa a míry od hran. Tentýž plán kreslí náhled a spouští klik,
// takže výsledek je přesně to, co bylo pod kurzorem.
import { accessoryBox, accessorySize, type AccessorySpec } from '../cabinet/accessory-box.ts';
import { fittingItemBoxes } from '../cabinet/custom-parts.ts';
import { itemBox, type CabinetFitting } from '../cabinet/fittings.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { freeUpholsterySide, hardFace, upholsterySide } from '../cabinet/upholstery-side.ts';
import type { FaceSpot } from '../item/face-spot.ts';
import type { MountSide } from '../item/mount-types.ts';
import { outerSide, uprightSides } from '../item/side-face.ts';
import type { Model } from '../model/types.ts';
import { boxSolid, softSolids, throughSolid, wedgeSolid } from './ghost.ts';
import { graphicPlan } from './graphic.ts';
import { withSupportType } from './part-ghost.ts';
import { boardIn, rectAt, toCabinet, uncutLow, type RectAt } from './rect.ts';
import type {
  AccessoryJob,
  BoardJob,
  CutoutJob,
  FittingJob,
  JobAim,
  JobPlan,
  SoftJob,
  SupportJob,
} from './types.ts';

interface In {
  readonly m: Model;
  readonly c: Cabinet;
  readonly b: Board;
  readonly spot: FaceSpot;
  readonly aim: JobAim;
}
type Made = Partial<JobPlan> & Pick<JobPlan, 'command'>;

const HOOK = { w: 14, h: 50, spacing: 150 };
const RAIL = { length: 600, h: 40 };
/** Tloušťka čalounění v náhledu, když ji určí až typ vzoru (pěna a podklad). */
const SOFT_T = 52;

const place = (r: RectAt | null) =>
  r ? { spans: r.spans, guides: r.guides, label: r.label, count: r.count } : {};
const no = (problem: string): Made => ({ command: { name: '', params: {} }, problem });

function soft({ m, c, b, spot }: In, j: SoftJob): Made {
  if (hardFace(b)) return no('Sklo a zrcadlo čalounit nejde. Ukažte jinou desku.');
  // Sedák viděný z hrany: kurzor nepozná, jestli jde o horní, nebo spodní plochu – platí horní.
  const seen = b.orientation === 'flat' && spot.seen !== 'both' ? 'top' : spot.side;
  const taken = (c.fittings ?? []).some(
    (f) => f.kind === 'upholstery' && f.host === b.id && upholsterySide(c, b, f.side) === seen,
  );
  if (taken)
    return no(
      freeUpholsterySide(c, b)
        ? 'Tahle strana už čalounění má. Vyberte ho a vzor změňte v Nastavit, nebo ukažte druhou stranu.'
        : 'Deska má čalounění z obou stran. Vyberte ho a vzor změňte v Nastavit.',
    );
  const part = { template: j.template, ...(j.materials && { materials: j.materials }) };
  const own = {
    side: seen,
    ...(j.thickness !== undefined && { thickness: j.thickness }),
    ...(j.inset && { inset: j.inset }),
  };
  const params = { cabinetId: c.id, kind: 'upholstery', host: b.id, part, ...own };
  const x: CabinetFitting = { id: '', kind: 'upholstery', host: b.id, ...own };
  const { fields, solids } = softSolids(m, c, b, x, j.thickness ?? SOFT_T);
  const problem = solids.length ? null : 'Odsazení od hran je větší než deska.';
  return {
    spot: { host: spot.host, side: seen },
    command: { name: 'cabinet.addFitting', params },
    fields,
    solids,
    problem,
  };
}

/** Přesun hotové řady na jiné místo, stranu nebo desku. */
const movedTo = (c: Cabinet, fittingId: string, own: Omit<CabinetFitting, 'id'>) => {
  const { kind: _, ...at } = own;
  return { name: 'cabinet.updateFitting', params: { cabinetId: c.id, fittingId, ...at } };
};

/** Háčky v řadě a lišta: střed řady je pod kurzorem. */
function row(i: In, j: FittingJob): Made {
  const { m, c, b, spot } = i;
  const hook = j.fitting === 'hook';
  const n = hook ? Math.max(1, j.count ?? 3) : 1;
  const free = Math.floor((b.length - 2 * HOOK.w) / Math.max(1, n - 1));
  const spacing = Math.max(20, Math.min(j.spacing ?? HOOK.spacing, free));
  const length = Math.min(j.length ?? RAIL.length, Math.max(50, b.length - 100));
  const size = hook ? { w: (n - 1) * spacing + HOOK.w, h: HOOK.h } : { w: length, h: RAIL.h };
  const r = rectAt(m, spot, b, size, i.aim);
  if (!r) return no('Tady žádná plocha není.');
  const at = toCabinet(b, r.u - size.w / 2, r.v);
  const own = {
    ...{ kind: j.fitting, host: b.id, side: spot.side, x: Math.round(at.along), z: Math.round(at.z) },
    ...(hook ? { count: n, spacing } : { length }),
  };
  return {
    ...place(r),
    command: j.moving
      ? movedTo(c, j.moving, own)
      : { name: 'cabinet.addFitting', params: { cabinetId: c.id, ...own } },
    solids: fittingItemBoxes(m, c, { id: '', ...own }).map((k) => boxSolid(m, c, itemBox(k))),
  };
}

/** Konzole, trny, kolečka a nožky mají místo dané deskou. */
function under({ m, c, b }: In, j: FittingJob): Made {
  const own = {
    ...{ kind: j.fitting, host: b.id },
    ...(j.count !== undefined && { count: j.count }),
  };
  const part = j.template && { part: { template: j.template } };
  const typed = j.template ? withSupportType(m, j.template) : { model: m };
  const ghost = { id: '', ...own, ...(typed.typeId && { typeId: typed.typeId }) };
  return {
    command: { name: 'cabinet.addFitting', params: { cabinetId: c.id, ...own, ...part } },
    solids: fittingItemBoxes(typed.model, c, ghost).flatMap((k) => k.map((q) => boxSolid(m, c, q))),
  };
}

/** LED pásek jde po celé délce desky: pod vodorovnou, na svislé na straně, na kterou se kliklo. */
function led({ m, c, b, spot }: In): Made {
  if (b.role === 'mirror') return no('Na zrcadlo LED pásek nepatří. Ukažte jinou desku.');
  // Bok z hrany (pohled zepředu) nemá stranu pod kurzorem: pásek svítí dovnitř kusu.
  const out = b.orientation === 'side' && spot.seen !== 'both' ? outerSide(c, b) : null;
  const inner = out && uprightSides(b).find((q) => q !== out);
  const side = b.orientation === 'flat' ? {} : { side: inner ?? spot.side };
  const own = { kind: 'led', host: b.id, ...side } as const;
  return {
    command: { name: 'cabinet.addFitting', params: { cabinetId: c.id, ...own } },
    solids: fittingItemBoxes(m, c, { id: '', ...own }).flatMap((k) => k.map((q) => boxSolid(m, c, q))),
  };
}

const UPRIGHT = new Set(['hook', 'hangerRail']);
function fitting(i: In, j: FittingJob): Made {
  if (j.fitting === 'led') return led(i);
  const flat = i.b.orientation === 'flat';
  if (UPRIGHT.has(j.fitting)) {
    if (hardFace(i.b)) return no('Na sklo a zrcadlo se nevěší. Ukažte jinou desku.');
    return flat ? no('Patří na svislou desku: bok, příčku, záda nebo čelo.') : row(i, j);
  }
  return flat ? under(i, j) : no('Patří na vodorovnou desku: polici nebo dno.');
}

function accessory(i: In, j: AccessoryJob): Made {
  const { m, c, b, spot, aim } = i;
  if (b.orientation === 'flat') return no('Patří na svislou desku: bok, příčku, záda nebo čelo.');
  if (hardFace(b)) return no('Na sklo a zrcadlo se nevěší. Ukažte jinou desku.');
  const { kind: _, accessory: kind, ...dims } = j;
  const spec: AccessorySpec = { kind, side: spot.side, ...dims };
  const { w, h } = accessorySize(c, { dx: b.length, dz: b.width }, spec);
  const r = rectAt(m, spot, b, { w, h }, aim);
  if (!r) return no('Tady žádná plocha není.');
  const at = toCabinet(b, r.u - w / 2, r.v - h / 2);
  const own = { ...spec, width: Math.round(w), x: Math.round(at.along), z: Math.round(at.z) };
  return {
    ...place(r),
    command: { name: 'cabinet.addAccessory', params: { cabinetId: c.id, host: b.id, ...own } },
    solids: [boxSolid(m, c, accessoryBox(c, b, own))],
  };
}

/** Podpěra stojí napříč pod deskou u její zadní hrany; kurzor určí místo podél desky. */
function support(i: In, j: SupportJob): Made {
  const { m, c, b, spot, aim } = i;
  if (b.orientation !== 'flat') return no('Podpěra patří pod vodorovnou desku. Ukažte na polici nebo desku.');
  const t = c.roles.carcass.thickness;
  const r = rectAt(m, spot, b, { w: t, h: 0 }, aim);
  if (!r) return no('Tady žádná plocha není.');
  const depth = Math.round(Math.min(j.depth, Math.max(50, b.width - 20)));
  const [x, y] = [Math.round(b.x + r.u - t / 2), b.y + b.width - depth];
  const z = b.z - j.height;
  const room = Math.floor(c.elevation + b.z);
  const board = {
    ...{ role: 'carcass', name: 'podpěra', orientation: 'side', x, y, z },
    ...{ length: depth, width: j.height, triangle: 'top-right' },
  };
  const tri = [
    { x: y + depth, y: z },
    { x: y + depth, y: b.z },
    { x: y, y: b.z },
  ];
  return {
    ...place(r),
    spans: r.spans.filter((s) => s.key === 'left'),
    guides: r.guides.filter((g) => g.axis === 'u'),
    // Jen vodorovné přichycení: výška podpěry je daná deskou.
    label: r.guides.some((g) => g.axis === 'u') ? (r.label?.split(', ')[0] ?? null) : null,
    command: { name: 'cabinet.addBoard', params: { cabinetId: c.id, ...board } },
    solids: [wedgeSolid(m, c, [x, x + t], tri)],
    problem: j.height > room ? `Pod deskou je k podlaze jen ${room} mm. Zmenšete výšku podpěry.` : null,
  };
}

const ring = (j: CutoutJob, u: number, v: number) =>
  j.shape === 'circle'
    ? Array.from({ length: 32 }, (_, k) => {
        const a = (k * Math.PI) / 16;
        return { x: u + (Math.cos(a) * j.width) / 2, y: v + (Math.sin(a) * j.width) / 2 };
      })
    : [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a = 0, e = 0]) => ({ x: u + (a * j.width) / 2, y: v + (e * j.depth) / 2 }));

function cutout(i: In, j: CutoutJob): Made {
  const { m, c, b, spot, aim } = i;
  const h = j.shape === 'circle' ? j.width : j.depth;
  const r = rectAt(m, spot, b, { w: j.width, h }, aim);
  if (!r) return no('Tady žádná plocha není.');
  const radius = Math.min(j.radius, j.width / 2, h / 2);
  const size = j.shape === 'circle' ? { width: j.width } : { width: j.width, depth: j.depth, radius };
  const y = r.v - uncutLow(b);
  const out = r.u < 0 || r.u > b.length || y < 0 || y > b.width;
  return {
    ...place(r),
    command: {
      name: 'cutout.add',
      params: { cabinetId: c.id, boardId: b.id, shape: j.shape, x: round(r.u), y: round(y), ...size },
    },
    solids: [throughSolid(m, spot, ring(j, r.u, r.v), b.thickness)],
    problem: out ? 'Střed výřezu leží mimo desku.' : null,
  };
}
const round = (v: number) => Math.round(v * 10) / 10;

function made(i: In, j: BoardJob): Made {
  switch (j.kind) {
    case 'soft':
      return soft(i, j);
    case 'fitting':
      return fitting(i, j);
    case 'accessory':
      return accessory(i, j);
    case 'support':
      return support(i, j);
    case 'cutout':
      return cutout(i, j);
    case 'graphic':
      return graphicPlan(i, j);
  }
}

/** Plán úkonu v místě kurzoru; null = pod kurzorem není deska téhle skříně. */
export function planBoardJob(m: Model, c: Cabinet, j: BoardJob, spot: FaceSpot, aim: JobAim): JobPlan | null {
  const b = boardIn(c, spot);
  if (!b) return null;
  return {
    ...{ spot: { host: spot.host, side: spot.side as MountSide }, boardId: b.id },
    ...{ solids: [], fields: [], lines: [], spans: [], guides: [], label: null, count: 0, problem: null },
    ...made({ m, c, b, spot, aim }, j),
  };
}
