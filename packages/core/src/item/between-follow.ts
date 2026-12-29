// Panel mezi skříněmi po příkazu (STAV-nabytek-atyp / panel 5): po posunu nebo změně skříní převezme novou šířku
// mezery; když už nesedí nebo skříň zmizela, vazba zůstane s poslední mírou a příkaz i kontrola to ohlásí.
import { cabinetBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { betweenState, movedBetween } from './between.ts';
import { itemCentre } from './face-frame.ts';
import { freeItem } from './frame.ts';
import { betweenOf, type BetweenMount } from './mount-types.ts';
import type { Item } from './types.ts';

/** Předmět v hlášce („Předmět N03“). */
export const itemLabel = (m: Model, it: Item): string =>
  `Předmět ${it.mark ?? m.itemTypes?.[it.typeId]?.mark ?? ''}`.trimEnd();

const close = (a: number, b: number) => Math.abs(a - b) < 0.01;

function untouched(before: Model, m: Model, it: Item, mount: BetweenMount): boolean {
  return (
    before.items?.[it.id] === it &&
    before.storeys === m.storeys &&
    before.itemTypes === m.itemTypes &&
    before.itemTemplates === m.itemTemplates &&
    mount.cabinets.every((id) => !id || before.cabinets?.[id] === m.cabinets?.[id])
  );
}

/** Založil hostitele tentýž příkaz? (kopie, vložení z knihovny) */
export const isNewHost = (before: Model, id: Id | null | undefined): boolean =>
  !!id && !before.cabinets?.[id];

/** Posunul příkaz panel sám? (uložení stejné, poloha jiná; nový kus ano, jen ne mezi novými skříněmi) */
function movedItself(before: Model, it: Item, mount: BetweenMount): boolean {
  const b = before.items?.[it.id];
  if (!b) return !mount.cabinets.every((id) => isNewHost(before, id));
  if (JSON.stringify(betweenOf(b)) !== JSON.stringify(mount)) return false;
  return !close(b.point.x, it.point.x) || !close(b.point.y, it.point.y) || !close(b.elevation, it.elevation);
}

/** Střed kusu v půdorysu (z obrysu všech dílců). */
function middle(m: Model, id: Id | null | undefined): Vec2 | null {
  const c = id ? m.cabinets?.[id] : undefined;
  if (!c) return null;
  const k = cabinetBox(c);
  return toPlan(cabinetFrame(m, c), k.x + k.dx / 2, k.y + k.dy / 2);
}

/** Pohnul příkaz celou dvojicí i s panelem? (vzdálenosti panelu a obou skříní zůstaly – posun, otočení, zrcadlo) */
function movedTogether(before: Model, m: Model, it: Item, mount: BetweenMount): boolean {
  const old = before.items?.[it.id];
  if (!old) return false;
  // Smazaná skříň (null) se neporovnává, stačí ta, která zůstala.
  const hosts = mount.cabinets.filter((id) => id && m.cabinets?.[id]);
  const spots = (x: Model, i: Item) => [itemCentre(x, i), ...hosts.map((id) => middle(x, id))];
  const [was, now] = [spots(before, old), spots(m, it)];
  if (!hosts.length || was.some((p) => !p)) return false;
  const far = (l: readonly (Vec2 | null)[], i: number, j: number) => dist(l[i] as Vec2, l[j] as Vec2);
  return was.every((_, i) => was.every((_p, j) => close(far(was, i, j), far(now, i, j))));
}

const same = (a: Item, b: Item) =>
  a.storeyId === b.storeyId &&
  close(a.point.x, b.point.x) &&
  close(a.point.y, b.point.y) &&
  close(a.rotation, b.rotation) &&
  close(a.elevation, b.elevation) &&
  JSON.stringify([a.mount, a.params]) === JSON.stringify([b.mount, b.params]);

function follow(before: Model, m: Model, it: Item, mount: BetweenMount): { it: Item; note?: string } {
  const what = itemLabel(m, it);
  const [a, b] = mount.cabinets.map((id) => (id && m.cabinets?.[id] ? id : null));
  const lost = a !== mount.cabinets[0] || b !== mount.cabinets[1];
  const left: BetweenMount = lost ? { ...mount, cabinets: [a ?? null, b ?? null] } : mount;
  // Panel, který do mezery nesedí, jde s celou dvojicí dál (vazba zůstává, kontrola ho hlásí dál).
  const kept = movedTogether(before, m, it, mount) ? left : null;
  const next = movedItself(before, it, mount) ? (movedBetween(m, it, left) ?? kept) : left;
  if (!next) return { it: freeItem(m, it), note: `${what} zůstal volně na místě – už neleží mezi skříněmi.` };
  const s = betweenState(m, it, next);
  // Mezera zanikla nebo do ní panel nesedí: zůstane s poslední mírou na místě a kontrola ho hlásí.
  const out = s.place && !s.problem ? { ...it, ...s.place, mount: next } : { ...it, mount: next };
  const old = before.items?.[it.id];
  const was =
    old && betweenOf(old) ? betweenState(before, old, betweenOf(old) as BetweenMount).problem : undefined;
  const note = s.problem && s.problem !== was ? `${what} už mezi skříněmi nesedí – ${s.problem}.` : undefined;
  return { it: same(it, out) ? it : out, ...(note && { note }) };
}

/** Panely mezi skříněmi po příkazu. */
export function followBetween(before: Model, m: Model, notes?: string[]): Model {
  let items = m.items;
  for (const it of Object.values(m.items ?? {})) {
    const mount = betweenOf(it);
    if (!mount || untouched(before, m, it, mount)) continue;
    const r = follow(before, m, it, mount);
    if (r.it !== it) items = { ...items, [it.id]: r.it };
    if (r.note) notes?.push(r.note);
  }
  return items === m.items ? m : { ...m, items };
}
