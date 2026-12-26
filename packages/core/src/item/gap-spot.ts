// Mezery v řadě nábytku (docs/maketa-menu-nabytku.md 3.5 a 6.4): kusy, které stojí vedle sebe čelem stejným směrem,
// a místa mezi nimi, kam jde vložit sedák nebo opěrák. Klik do mezery převezme její šířku (item/between.ts).
import { boxIn, cabinetBox, cabinetFrame, toLocal, type LocalBox } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

/** Nejužší mezera, do které jde sedák vložit, a nejširší, která ještě patří k řadě (mm). */
const NARROW = 100;
const WIDE = 4000;

/** Kus řady v soustavě kusu, od kterého se řada hledá (výšky od podlahy podlaží). */
export interface RowPiece {
  readonly cabinet: Cabinet;
  readonly box: LocalBox;
}

export interface RowGap {
  readonly cabinets: readonly [Id, Id];
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  /** Výška nižšího kusu. */
  readonly top: number;
}

const sameWay = (a: number, b: number) => {
  const d = (((a - b) % 360) + 360) % 360;
  return Math.min(d, 360 - d) < 0.5;
};

/** Kusy v řadě s `c` zleva doprava. */
export function cabinetRow(m: Model, c: Cabinet): RowPiece[] {
  const base = cabinetFrame(m, c);
  const own = cabinetBox(c);
  return Object.values(m.cabinets ?? {})
    .filter((x) => x.storeyId === c.storeyId && sameWay(x.angle, c.angle) && x.boards.length > 0)
    .map((x) => ({ cabinet: x, box: boxIn(cabinetFrame(m, x), base, cabinetBox(x)) }))
    .map((p) => ({ ...p, box: { ...p.box, z: p.box.z + p.cabinet.elevation } }))
    .filter(({ box: k }) => Math.min(k.y + k.dy, own.y + own.dy) - Math.max(k.y, own.y) > 50)
    .sort((a, b) => a.box.x - b.box.x);
}

/** Mezery mezi sousedy řady; kusy nad sebou (horní a spodní skříňka) mezeru netvoří. */
export function gapsIn(row: readonly RowPiece[]): RowGap[] {
  return row.flatMap((a) => {
    const level = (p: RowPiece) =>
      Math.min(p.box.z + p.box.dz, a.box.z + a.box.dz) - Math.max(p.box.z, a.box.z) > 100;
    const x0 = a.box.x + a.box.dx;
    const b = row.find((p) => p !== a && level(p) && p.box.x >= x0 - 1);
    if (!b || b.box.x - x0 < NARROW || b.box.x - x0 > WIDE) return [];
    return [
      {
        ...{ cabinets: [a.cabinet.id, b.cabinet.id] as const, x0, x1: b.box.x },
        y0: Math.max(a.box.y, b.box.y),
        y1: Math.min(a.box.y + a.box.dy, b.box.y + b.box.dy),
        top: Math.min(a.box.z + a.box.dz, b.box.z + b.box.dz),
      },
    ];
  });
}

/** Mezera mezi dvěma kusy nábytku pod bodem půdorysu. */
export function gapInPlan(m: Model, storeyId: Id, p: Vec2): RowGap | null {
  for (const c of Object.values(m.cabinets ?? {})) {
    if (c.storeyId !== storeyId || !c.boards.length) continue;
    const l = toLocal(cabinetFrame(m, c), p);
    // Řada se skládá jen pro kus, od kterého bod leží vpravo a v jeho hloubce.
    const k = cabinetBox(c);
    const right = l.x - k.x - k.dx;
    if (right <= 0 || right > WIDE || l.y <= k.y || l.y >= k.y + k.dy) continue;
    const g = gapsIn(cabinetRow(m, c)).find(
      (x) => x.cabinets[0] === c.id && l.x > x.x0 && l.x < x.x1 && l.y > x.y0 && l.y < x.y1,
    );
    if (g) return g;
  }
  return null;
}
