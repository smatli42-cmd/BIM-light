// Výřez z modelu předmětu (navrh-jednotny-predmet, etapa J2; dříve E4e): předmět, jehož model nese díl výřez
// (dřez, umyvadlo, varná deska), vyřízne ho v ploše, na které leží – v hostiteli z uložení `mount face`
// (pracovní deska nebo vodorovný dílec skříně), nikdy podle bodu (Rozhodl Code 4). Po každém příkazu se
// výřezy se `source` přepočtou; ruční výřezy zůstanou. Volný nebo zbouraný kus výřez nedělá.
import { cabinetFrame, toLocal } from '../cabinet/frame.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { itemFrame, itemShape, itemToPlan } from '../item/frame.ts';
import { faceOf, type FaceHost } from '../item/mount-types.ts';
import { sideCutouts } from '../item/side-face.ts';
import type { Item, ItemCut } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { allWorktops } from '../worktop/geometry.ts';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import type { Cutout } from './types.ts';

/** Klíč hostitele výřezu: `w:<deska>` nebo `b:<skříň>:<dílec>`. */
const keyOf = (h: FaceHost) => ('worktop' in h ? `w:${h.worktop}` : `b:${h.board[0]}:${h.board[1]}`);

/** Body obrysu výřezu vůči středu v rovině hostitele před natočením o `angle` (°); zrcadlení kusu se projeví. */
function polygonPoints(cut: ItemCut, at: (x: number, y: number) => Vec2, angle: number): Vec2[] | undefined {
  if (cut.shape !== 'polygon' || !cut.points) return undefined;
  const c = at(cut.x + cut.dx / 2, cut.y + cut.dy / 2);
  const t = (-angle * Math.PI) / 180;
  const pts = cut.points.map((q) => {
    const p = at(q.x, q.y);
    const [dx, dy] = [p.x - c.x, p.y - c.y];
    return { x: dx * Math.cos(t) - dy * Math.sin(t), y: dx * Math.sin(t) + dy * Math.cos(t) };
  });
  return signedArea(pts) < 0 ? pts.reverse() : pts;
}

/** Výřez dílu `cut` kusu v rovině hostitele (deska = půdorys, dílec = rovina dílce od jeho rohu). */
function cutoutOf(m: Model, it: Item, host: FaceHost, cut: ItemCut, n: number, width: number): Cutout | null {
  const fr = itemFrame(m, it, width);
  const c = itemToPlan(fr, cut.x + cut.dx / 2, cut.y + cut.dy / 2);
  const own = {
    id: n ? `${it.id}-${n + 1}` : it.id,
    shape: cut.shape,
    width: cut.dx,
    depth: cut.shape === 'circle' ? cut.dx : cut.dy,
    radius: cut.radius,
    source: it.id,
  };
  const plan = (x: number, y: number) => itemToPlan(fr, x, y);
  if ('worktop' in host) {
    const points = polygonPoints(cut, plan, it.rotation);
    return { ...own, x: c.x, y: c.y, angle: it.rotation, ...(points && { points }) };
  }
  const cab = m.cabinets?.[host.board[0]];
  const b = cab?.boards.find((x) => x.id === host.board[1]);
  if (!cab || !b) return null;
  const cf = cabinetFrame(m, cab);
  const l = toLocal(cf, c);
  const angle = it.rotation - cab.angle;
  const points = polygonPoints(cut, (x, y) => toLocal(cf, plan(x, y)), angle);
  return { ...own, x: l.x - b.x, y: l.y - b.y, angle, ...(points && { points }) };
}

/** Výřezy kusu a klíč hostitele; žádné = volný, zbouraný nebo bez dílu výřez. */
export function itemCutouts(m: Model, it: Item): { host: FaceHost; key: string; cutouts: Cutout[] } | null {
  const face = faceOf(it);
  if (!face || face.side === 'bottom' || it.status === 'demolished') return null;
  if (face.side === 'side') {
    const cutouts = sideCutouts(m, it, face);
    return cutouts.length ? { host: face.host, key: keyOf(face.host), cutouts } : null;
  }
  const s = itemShape(m, it);
  if (!s?.cuts?.length) return null;
  const cutouts = s.cuts.flatMap((c, n) => cutoutOf(m, it, face.host, c, n, s.width) ?? []);
  return cutouts.length ? { host: face.host, key: keyOf(face.host), cutouts } : null;
}

const hasSourced = (m: Model) =>
  allWorktops(m).some((w) => w.cutouts?.some((c) => c.source)) ||
  Object.values(m.cabinets ?? {}).some((c) => c.boards.some((b) => b.cutouts?.some((x) => x.source)));

/** Nové výřezy hostitele: ruční + od předmětů; stejný obsah = tentýž objekt (model se nemění). */
function merged<T extends { cutouts?: readonly Cutout[] }>(x: T, mine: readonly Cutout[] = []): T {
  const old = x.cutouts ?? [];
  if (!old.length && !mine.length) return x;
  const next = [...old.filter((c) => !c.source), ...mine];
  if (JSON.stringify(next) === JSON.stringify(old)) return x;
  const { cutouts: _, ...rest } = x;
  return (next.length ? { ...rest, cutouts: next } : rest) as T;
}

function withHits(m: Model, byHost: Map<string, Cutout[]>): Model {
  let worktops = m.worktops;
  for (const w of allWorktops(m)) {
    const n = merged(w, byHost.get(`w:${w.id}`));
    if (n !== w) worktops = { ...worktops, [w.id]: n };
  }
  let cabinets = m.cabinets;
  for (const c of Object.values(m.cabinets ?? {})) {
    const boards: Board[] = c.boards.map((b) => merged(b, byHost.get(`b:${c.id}:${b.id}`)));
    if (boards.some((b, i) => b !== c.boards[i]))
      cabinets = { ...cabinets, [c.id]: { ...c, boards } as Cabinet };
  }
  return worktops === m.worktops && cabinets === m.cabinets ? m : { ...m, worktops, cabinets };
}

/** Výřezy od předmětů po změně modelu (polohu a výšku kusu už dopočetlo uložení – followMounts). */
export function followCutouts(m: Model): Model {
  const byHost = new Map<string, Cutout[]>();
  for (const it of Object.values(m.items ?? {})) {
    const got = itemCutouts(m, it);
    if (got) byHost.set(got.key, [...(byHost.get(got.key) ?? []), ...got.cutouts]);
  }
  if (!byHost.size && !hasSourced(m)) return m;
  return withHits(m, byHost);
}
