// Rozumné místo doplňku na vybrané desce bez míření (pokyn uživatele 2026-12-27): háčky a lišta ve třech čtvrtinách
// výšky, zrcadlo uprostřed, polička pod horní hranou, vždy na středu délky; na boku a příčce dovnitř kusu, na čele zvenku.
// Obsazené místo přeskočí, a není-li volné, ukáže ho klik.
import { accessoryBox, accessorySize } from '../cabinet/accessory-box.ts';
import { fittingSide } from '../cabinet/fitting-side.ts';
import { boardBox } from '../cabinet/frame.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { faceRange } from '../item/face-edges.ts';
import type { FaceSpot } from '../item/face-spot.ts';
import type { Model } from '../model/types.ts';
import { toCabinet } from './rect.ts';
import { planBoardJob } from './plan.ts';
import type { AccessoryJob, BoardJob, JobPlan } from './types.ts';

/** Výška háčku i lišty s rezervou, o kterou se další řada posune (mm). */
const ROW = 120;
/** O kolik níž přijde další polička (mm). */
const SHELF_STEP = 300;

/** Výšky háčků a lišt, které na téže straně desky už jsou (v soustavě skříně). */
const takenRows = (c: Cabinet, b: Board, side: string) =>
  (c.fittings ?? [])
    .filter((f) => (f.kind === 'hook' || f.kind === 'hangerRail') && f.host === b.id)
    .filter((f) => fittingSide(c, b, f) === side)
    .map((f) => f.z ?? b.z + b.width * 0.75);

/** Stojí na místě doplňku už jiný ručně přidaný dílec? */
function occupied(c: Cabinet, b: Board, job: AccessoryJob, z: number): boolean {
  const { kind: _, accessory, ...size } = job;
  const k = accessoryBox(c, b, { ...size, kind: accessory, z });
  const hit = (a: number, da: number, o: number, od: number) => a < o + od - 0.5 && o < a + da - 0.5;
  return c.boards.some((x) => {
    if (x.gen || x.id === b.id) return false;
    const o = boardBox(x);
    return hit(k.x, k.dx, o.x, o.dx) && hit(k.y, k.dy, o.y, o.dy) && hit(k.z, k.dz, o.z, o.dz);
  });
}

/** Zrcadlo nejvýš tak velké, aby kolem něj deska zbyla. */
const fitted = (b: Board, job: BoardJob): BoardJob =>
  job.kind === 'accessory' && job.accessory === 'mirror'
    ? {
        ...job,
        width: Math.min(job.width ?? 400, Math.max(50, b.length - 100)),
        height: Math.min(job.height ?? 1000, Math.max(50, b.width - 200)),
      }
    : job;

/** Plán doplňku na vybrané svislé desce; null = úkon na ni nepatří a místo ukáže klik. */
export function planOnBoard(m: Model, c: Cabinet, b: Board, job: BoardJob): JobPlan | null {
  const j = fitted(b, job);
  const spot = defaultSpot(m, c, b, j);
  return spot && planBoardJob(m, c, j, spot, { tol: 0 });
}

function defaultSpot(m: Model, c: Cabinet, b: Board, job: BoardJob): FaceSpot | null {
  const row = job.kind === 'fitting' && (job.fitting === 'hook' || job.fitting === 'hangerRail');
  if (b.orientation === 'flat' || !(row || job.kind === 'accessory')) return null;
  const side = fittingSide(c, b, { kind: 'hook' });
  const host = { board: [c.id, b.id] as const };
  const r = side && faceRange(m, host, side);
  if (!side || !r) return null;
  const tall = r.v1 - r.v0;
  const at = (v: number): FaceSpot => ({ host, side, u: (r.u0 + r.u1) / 2, v, seen: 'both' });
  if (job.kind === 'accessory') {
    const { h } = accessorySize(c, { dx: b.length, dz: b.width }, { ...job, kind: job.accessory });
    const free = (v: number) => !occupied(c, b, job, toCabinet(b, 0, v - h / 2).z);
    const middle = r.v0 + tall / 2;
    if (job.accessory === 'mirror') return free(middle) ? at(middle) : null;
    for (let v = tall > 600 ? r.v1 - 300 + h / 2 : middle; v > r.v0 + h; v -= SHELF_STEP)
      if (free(v)) return at(v);
    return null;
  }
  const taken = takenRows(c, b, side);
  const start = r.v0 + tall * 0.75;
  for (let v = start; v > r.v0 + ROW; v -= ROW)
    if (taken.every((z) => Math.abs(z - toCabinet(b, 0, v).z) >= ROW - 1)) return at(v);
  return null;
}
