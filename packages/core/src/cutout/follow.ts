// Výřez svázaný s předmětem (E4e, navrh-editor-skrine 7.2 bod 4, základ 19): předmět, jehož typ nese výřez
// (dřez, umyvadlo, později varná deska), leží na pracovní desce nebo na nejvyšším vodorovném dílci skříně
// pod středem výřezu. Po každém příkazu se výřezy se `source` přepočtou: posun předmětu posune výřez,
// smazání nebo posun mimo desku ho odebere a předmět se přichytí na horní líc hostitele. Ruční výřezy
// zůstanou, jak jsou. Bez předmětů s výřezem a bez výřezů od předmětů se nic nepočítá.
import { insideRing } from '../covering/clip-line.ts';
import { cabinetFrame, toLocal } from '../cabinet/frame.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { TEMPLATES, type ItemTemplate } from '../item/templates/index.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { allWorktops, worktopGeometry } from '../worktop/geometry.ts';
import type { Cutout, CutoutSpec } from './types.ts';

interface Placed {
  readonly item: Item;
  readonly spec: CutoutSpec;
  readonly center: Vec2;
}

/** Kde výřez skončí: klíč hostitele (`w:<deska>` nebo `b:<skříň>:<dílec>`), výřez a horní líc. */
interface Hit {
  readonly key: string;
  readonly cutout: Cutout;
  readonly top: number;
}

/**
 * Výřez kusu: údaj typu (Rozhodl Code 7.5 / 4). Když typ nese výchozí výřez šablony (nezměněný
 * itemType.setCutout), počítá se z parametrů kusu – větší dřez u kusu dá větší výřez.
 */
export function cutoutSpecOf(m: Model, item: Item): CutoutSpec | undefined {
  const t = m.itemTypes?.[item.typeId];
  if (!t?.cutout) return undefined;
  const tpl = TEMPLATES[t.source.template] as ItemTemplate | undefined;
  const auto = tpl?.cutout && JSON.stringify(tpl.cutout(t.params)) === JSON.stringify(t.cutout);
  return auto && tpl.cutout ? tpl.cutout(item.params) : t.cutout;
}

function placed(m: Model): Placed[] {
  return Object.values(m.items ?? {}).flatMap((item) => {
    // Zbouraný předmět výřez nedělá (stav jako u kresby a výkazů).
    const spec = item.status === 'demolished' ? undefined : cutoutSpecOf(m, item);
    if (!spec) return [];
    const a = (item.rotation * Math.PI) / 180;
    const center = {
      x: item.point.x + Math.sin(a) * spec.offset,
      y: item.point.y - Math.cos(a) * spec.offset,
    };
    return [{ item, spec, center }];
  });
}

const cutoutOf = (p: Placed, x: number, y: number, angle: number): Cutout => ({
  id: p.item.id,
  shape: p.spec.shape,
  x,
  y,
  width: p.spec.width,
  depth: p.spec.shape === 'circle' ? p.spec.width : p.spec.depth,
  radius: p.spec.radius,
  angle,
  source: p.item.id,
});

function onWorktop(m: Model, p: Placed): Hit | null {
  for (const w of allWorktops(m)) {
    if (w.storeyId !== p.item.storeyId) continue;
    const g = worktopGeometry(m, w);
    if (g?.outline.some((o) => insideRing(p.center, o.outer)))
      return { key: `w:${w.id}`, cutout: cutoutOf(p, p.center.x, p.center.y, p.item.rotation), top: g.z1 };
  }
  return null;
}

function onCabinet(m: Model, p: Placed): Hit | null {
  let best: Hit | null = null;
  for (const c of Object.values(m.cabinets ?? {})) {
    if (c.storeyId !== p.item.storeyId) continue;
    const f = cabinetFrame(m, c);
    const l = toLocal(f, p.center);
    // Jen horní dílec skříně (strop, horní deska); mezi nosnými lištami výřez nevznikne (ne ve dně).
    const flat = c.boards.filter((b) => b.orientation === 'flat');
    const cabTop = Math.max(...flat.map((b) => b.z + b.thickness));
    for (const b of flat) {
      if (b.z + b.thickness < cabTop - 1) continue;
      if (l.x < b.x || l.x > b.x + b.length || l.y < b.y || l.y > b.y + b.width) continue;
      const top = f.z0 + b.z + b.thickness;
      if (best && best.top >= top) continue;
      const cut = cutoutOf(p, l.x - b.x, l.y - b.y, p.item.rotation - c.angle);
      best = { key: `b:${c.id}:${b.id}`, cutout: cut, top };
    }
  }
  return best;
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

/** Výřezy od předmětů po změně modelu a předměty přichycené na horní líc hostitele. */
export function followCutouts(m: Model): Model {
  const ps = placed(m);
  if (!ps.length && !hasSourced(m)) return m;
  const byHost = new Map<string, Cutout[]>();
  let items = m.items;
  for (const p of ps) {
    const hit = onWorktop(m, p) ?? onCabinet(m, p);
    if (!hit) continue;
    byHost.set(hit.key, [...(byHost.get(hit.key) ?? []), hit.cutout]);
    const elevation = hit.top - p.spec.below - (m.storeys[p.item.storeyId]?.elevation ?? 0);
    if (Math.abs(elevation - p.item.elevation) > 0.01)
      items = { ...items, [p.item.id]: { ...p.item, elevation } };
  }
  const out = withHits(m, byHost);
  return items === m.items ? out : { ...out, items };
}
