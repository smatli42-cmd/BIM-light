// Nábytek a předměty pod bodem v půdorysu v pořadí kliku (pravidla-interakce: Výběr; STAV-predmet, Rozhodl Code –
// osazení 16): kus, který leží nahoře na jiném (umyvadlo v desce, tiskárna na stole, nástavec na komodě), má přednost
// před tím, na čem leží. Zbytek jako dosud: hrana a přesah pracovní desky, skříně, vnitřek desky, předměty na zemi.
import { boardBox, cabinetBox, cabinetFrame, toLocal } from '../cabinet/frame.ts';
import { cabinetsAt } from '../cabinet/pick.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemShape } from '../item/frame.ts';
import { faceOf, type FaceHost } from '../item/mount-types.ts';
import { isThin, itemsAt } from '../item/pick.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { worktopsAt } from '../worktop/pick.ts';

export interface FurnitureHit {
  readonly kind: 'item' | 'cabinet' | 'worktop';
  readonly id: Id;
}

/** Spodek kusu dosedá na vršek jiného, liší-li se výšky nejvýš o tolik (mm). */
const REST = 10;

/** Výška spodku a vršku kusu nad ±0. */
function levels(m: Model, h: FurnitureHit): { z0: number; z1: number } | null {
  const it = h.kind === 'item' ? m.items[h.id] : undefined;
  const c = h.kind === 'cabinet' ? m.cabinets[h.id] : undefined;
  const w = h.kind === 'worktop' ? m.worktops[h.id] : undefined;
  if (it) {
    const s = itemShape(m, it);
    const { z0 } = itemFrame(m, it, s?.width ?? 0);
    return { z0, z1: z0 + (s?.height ?? 0) };
  }
  if (c) {
    const [z, k] = [cabinetFrame(m, c).z0, cabinetBox(c)];
    return { z0: z + k.z, z1: z + k.z + k.dz };
  }
  return (w && worktopGeometry(m, w)) ?? null;
}

/** Leží předmět na dílci uvnitř skříně, který pod bodem zakrývá jiný vodorovný dílec nebo pracovní deska? */
function covered(m: Model, host: FaceHost, p: Vec2, all: readonly FurnitureHit[]): boolean {
  const c = 'board' in host ? m.cabinets[host.board[0]] : undefined;
  const own = c?.boards.find((b) => 'board' in host && b.id === host.board[1]);
  if (!c || !own) return false;
  const f = cabinetFrame(m, c);
  const q = toLocal(f, p);
  const top = own.z + own.thickness;
  const over = c.boards.some((b) => {
    const k = boardBox(b);
    const flat = b.orientation !== 'front' && b.orientation !== 'side';
    return flat && k.z >= top && q.x >= k.x && q.x <= k.x + k.dx && q.y >= k.y && q.y <= k.y + k.dy;
  });
  return over || all.some((h) => h.kind === 'worktop' && (levels(m, h)?.z1 ?? 0) > f.z0 + top + REST);
}

/**
 * Leží kus na jiném kusu pod týmž bodem? Předmět uložený na horním líci vždy (i okraj přes hranu desky), jen ne na
 * polici schované ve skříni. Pracovní
 * deska a krycí deska sestavy ne: leží na skříňkách a klik do nich vybírá skříňku.
 */
function onTop(m: Model, h: FurnitureHit, p: Vec2, all: readonly FurnitureHit[]): boolean {
  if (h.kind === 'worktop' || m.cabinets[h.id]?.shared) return false;
  const it = h.kind === 'item' ? m.items[h.id] : undefined;
  if (it?.mount) {
    const face = faceOf(it);
    return face?.side === 'top' && !covered(m, face.host, p, all);
  }
  const own = levels(m, h);
  if (!own) return false;
  return all.some((x) => {
    const z = x.id === h.id ? null : levels(m, x);
    return !!z && own.z1 > z.z1 && Math.abs(own.z0 - z.z1) <= REST;
  });
}

/**
 * Kusy pod bodem, první = co vybere klik; tenký kus (sklo zástěny) se bere do `tol` od hrany a před tím, vedle čeho stojí,
 * ostatní předměty do `tol` od hrany, jen když pod bodem nic jiného není; `inside` = i pracovní deska pod vnitřkem (jen pro Tab).
 */
export function furnitureUnder(m: Model, view: View, p: Vec2, tol: number, inside = false): FurnitureHit[] {
  const edge = worktopsAt(m, view, p, tol);
  const deep = inside ? worktopsAt(m, view, p, tol, true).filter((id) => !edge.includes(id)) : [];
  const of = (kind: FurnitureHit['kind'], ids: readonly Id[]) => ids.map((id) => ({ kind, id }));
  const all = [
    ...of('worktop', edge),
    ...of('cabinet', cabinetsAt(m, view, p)),
    ...of('worktop', deep),
    ...of('item', itemsAt(m, view, p)),
  ];
  const near = of('item', itemsAt(m, view, p, tol));
  if (!all.length) return near;
  const thin = near.filter((h) => isThin(m, h.id, tol));
  // Co kus nese, se hledá i mezi deskami pod vnitřkem, které klik sám nevybírá.
  const under = inside ? all : [...all, ...of('worktop', worktopsAt(m, view, p, tol, true))];
  const top = all.filter((h) => onTop(m, h, p, under));
  const height = (h: FurnitureHit) => levels(m, h)?.z1 ?? 0;
  const first = [...thin, ...top.sort((a, b) => height(b) - height(a))];
  const seen = new Set(first.map((h) => h.id));
  return [...first, ...all.filter((h) => !seen.has(h.id))].filter(
    (h, i, l) => l.findIndex((x) => x.id === h.id) === i,
  );
}
