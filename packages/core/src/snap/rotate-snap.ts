// Otočení výběru (pokyn uživatele 2026-12-12, platí pro celý program – Otočit i radiální Pole; základ 20):
// střed otáčení se přichytí ke středu výběru (střed obálky), ke středu každého prvku, k jeho úchytům
// (rohy, konce) a ke středům jeho hran; úhel otočení se přichytává po kroku (výchozí 45°).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { selectionGrips } from '../transform/registry.ts';
import type { SelectionIds } from '../transform/types.ts';

/** Výchozí krok úhlu otočení (°). */
export const ROTATE_STEP = 45;

/** Bod přichycení s vlastním popiskem u kurzoru. */
export type SnapExtraPoint = Vec2 & { readonly label?: string };

export interface RotateCenterSnap {
  /** Střed obálky výběru; null = nic vybráno. */
  readonly center: Vec2 | null;
  /** Body přichycení středu otáčení (první je střed výběru). */
  readonly points: SnapExtraPoint[];
}

const middle = (ps: readonly Vec2[]): Vec2 => {
  const xs = ps.map((p) => p.x);
  const ys = ps.map((p) => p.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
};

/** Středy hran mezi po sobě jdoucími úchyty (obrys od 3 bodů se uzavře). */
const edgeMids = (ps: readonly Vec2[]): Vec2[] =>
  ps.flatMap((a, i) => {
    const b = ps[i + 1] ?? (ps.length >= 3 ? ps[0] : undefined);
    return b && Math.hypot(b.x - a.x, b.y - a.y) > 1 ? [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }] : [];
  });

/** Body pro střed otáčení vybraných prvků (všechny druhy prvků přes úchyty registru posunovačů). */
export function rotateCenterSnap(model: Model, sel: SelectionIds): RotateCenterSnap {
  const byId = new Map<Id, Vec2[]>();
  for (const g of selectionGrips(model, sel)) {
    const list = byId.get(g.id) ?? [];
    list.push({ x: g.point.x, y: g.point.y });
    byId.set(g.id, list);
  }
  const all = [...byId.values()].flat();
  if (!all.length) return { center: null, points: [] };
  const center = middle(all);
  const own = [...byId.values()].flatMap((ps) => [
    ...(ps.length > 1 ? [{ ...middle(ps), label: 'střed prvku' }] : []),
    ...ps.map((p) => ({ ...p, label: 'úchyt' })),
    ...edgeMids(ps).map((p) => ({ ...p, label: 'střed hrany' })),
  ]);
  return { center, points: [{ ...center, label: 'střed výběru' }, ...own] };
}

/** Úhel otočení (°) zaokrouhlený na krok; `free` (Shift, vypnuté přichytávání) nechá úhel volný. */
export function snapRotation(deg: number, step = ROTATE_STEP, free = false): number {
  if (free || !(step > 0)) return Math.round(deg * 100) / 100;
  const r = Math.round(deg / step) * step;
  return r === 0 ? 0 : r;
}
