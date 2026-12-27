// Rozumné místo doplňku na vybrané desce bez míření (pokyn uživatele 2026-12-27): háčky a lišta ve třech čtvrtinách
// výšky, zrcadlo uprostřed, polička pod horní hranou, vždy na středu délky a dovnitř kusu. Obsazenou výšku přeskočí.
import { accessorySize } from '../cabinet/accessory-box.ts';
import { fittingSide } from '../cabinet/fitting-side.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { faceRange } from '../item/face-edges.ts';
import type { FaceSpot } from '../item/face-spot.ts';
import type { Model } from '../model/types.ts';
import { toCabinet } from './rect.ts';
import { planBoardJob } from './plan.ts';
import type { BoardJob, JobPlan } from './types.ts';

/** Výška háčku i lišty s rezervou, o kterou se další řada posune (mm). */
const ROW = 120;

/** Výšky háčků a lišt, které na téže straně desky už jsou (v soustavě skříně). */
const takenRows = (c: Cabinet, b: Board, side: string) =>
  (c.fittings ?? [])
    .filter((f) => (f.kind === 'hook' || f.kind === 'hangerRail') && f.host === b.id)
    .filter((f) => fittingSide(c, b, f) === side)
    .map((f) => f.z ?? b.z + b.width * 0.75);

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
    if (job.accessory === 'mirror') return at(r.v0 + tall / 2);
    return at(tall > 600 ? r.v1 - 300 + h / 2 : r.v0 + tall / 2);
  }
  const taken = takenRows(c, b, side);
  const start = r.v0 + tall * 0.75;
  for (let v = start; v > r.v0 + ROW; v -= ROW)
    if (taken.every((z) => Math.abs(z - toCabinet(b, 0, v).z) >= ROW - 1)) return at(v);
  return at(start);
}
