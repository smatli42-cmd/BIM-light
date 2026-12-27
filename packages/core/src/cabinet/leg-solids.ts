// Tělesa nožek a klipů skříně na nožkách (navrh-nozky, odpověď uživatele 2026-12-21): válec Ø 40 od podlahy
// ke dnu jako 16boký hranol; v půdorysu kruh, v řezu obdélník. Klíče těles `leg:<pořadí>`, `clip:<pořadí>`.
// Kresba v půdorysu čárkovaně (nožky jemná, lišta střední podrobnost) z položek kresby (funkce grafiky).
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { slotOf } from '../item/mount-types.ts';
import { bayFace } from './bay.ts';
import { clipBoxByRoof } from './clip.ts';
import { boardBox, boxOutline, cabinetFrame, toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import { cabinetLegs } from './leg-clear.ts';
import { clipBoxes, type LegPoint } from './legs.ts';
import type { Cabinet } from './types.ts';

const SIDES = 16;
export const LEG_PREFIX = 'leg:';
const CLIP_PREFIX = 'clip:';
/** Nožky myčky: osa od líce korpusů, od zadní roviny linky a od kraje místa (mm). */
const BAY_FOOT = { front: 140, rear: 70, side: 60, diameter: 35 } as const;
export const isLegId = (id: string) => id.startsWith(LEG_PREFIX);
export const isClipId = (id: string) => id.startsWith(CLIP_PREFIX);

/** Kvádr nožky podle id výběru `leg:<pořadí>` (null = nožka není). */
export function legBox(m: Model, c: Cabinet, id: string): LocalBox | null {
  const l = cabinetLegs(m, c);
  const q = l?.points[Number(id.slice(LEG_PREFIX.length)) - 1];
  if (!l || !q) return null;
  const r = l.diameter / 2;
  return { x: q.x - r, y: q.y - r, z: 0, dx: l.diameter, dy: l.diameter, dz: l.height };
}

/** Obrys nožky v půdorysu (proti směru hodin). */
export function legRing(f: CabinetFrame, q: Pick<LegPoint, 'x' | 'y'>, d: number): Vec2[] {
  return Array.from({ length: SIDES }, (_, i) => {
    const a = (2 * Math.PI * i) / SIDES;
    return toPlan(f, q.x + (Math.cos(a) * d) / 2, q.y + (Math.sin(a) * d) / 2);
  });
}

/** Vlastní nožky myčky v místě linky (kresba; nenastavují se ani nevypisují – patří spotřebiči). */
function bayFeet(m: Model, c: Cabinet): { points: LegPoint[]; diameter: number; height: number } | null {
  const k = c.corpus;
  const it = k?.bay && Object.values(m.items).find((x) => slotOf(x)?.cabinetId === c.id);
  const height = it ? it.elevation - c.elevation : 0;
  if (!k || height < 1) return null;
  const [front, rear] = [bayFace(c) + BAY_FOOT.front, k.depth - BAY_FOOT.rear];
  const points = [BAY_FOOT.side, k.width - BAY_FOOT.side].flatMap((x): LegPoint[] => [
    { x, y: front, row: 'front' },
    { x, y: rear, row: 'rear' },
  ]);
  return { points, diameter: BAY_FOOT.diameter, height };
}

export function legSolids(model: Model, c: Cabinet) {
  const l = bayFeet(model, c) ?? cabinetLegs(model, c);
  if (!l) return [];
  const f = cabinetFrame(model, c);
  const prism = (id: string, ring: Vec2[], z0: number, z1: number) =>
    clipBoxByRoof(ring, f.z0 + z0, f.z0 + z1, []).pieces.map((faces) => ({
      ...{ faces, key: id, boardId: id, materialId: null, clipped: false },
    }));
  return [
    ...l.points.flatMap((q, i) => prism(`${LEG_PREFIX}${i + 1}`, legRing(f, q, l.diameter), 0, l.height)),
    ...clipBoxes(c).flatMap((k, i) => prism(`${CLIP_PREFIX}${i + 1}`, boxOutline(f, k), k.z, k.z + k.dz)),
  ];
}

/** Nožky a soklová lišta v půdorysu (skryté pod korpusem). */
export function drawLegsPlan(m: Model, c: Cabinet, f: CabinetFrame, gx: ElementGraphics): Primitive[] {
  const l = cabinetLegs(m, c);
  if (!l || !gx.effect.visible) return [];
  const legs = gx.item('cabinet.legs')?.stroke;
  const rail = gx.item('cabinet.plinthRail')?.stroke;
  const board = c.boards.find((b) => b.gen === 'plinth');
  const ring = (points: Vec2[], stroke: NonNullable<typeof legs>, role: string): Primitive => ({
    ...{ kind: 'line', points, closed: true, stroke, source: { elementId: c.id, role } },
  });
  return [
    ...(rail && board ? [ring(boxOutline(f, boardBox(board)), rail, 'soklová lišta')] : []),
    ...(legs ? l.points.map((q, i) => ring(legRing(f, q, l.diameter), legs, `nožka ${i + 1}`)) : []),
  ];
}
