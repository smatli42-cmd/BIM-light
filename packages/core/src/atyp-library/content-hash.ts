// Otisk obsahu vložené kopie z knihovny nábytku (maketa docs/maketa-moje-atypy.md bod 9, A5b-2): krátký kód
// z dílců, přihrádek, čel a spotřebičů atypu (u sestavy i ze vzájemné polohy kusů). Ukládá se do odkazu
// při vložení, aktualizaci a uložení do knihovny; jiný otisk později = „Upraveno v projektu“. Neobsahuje
// polohu, natočení, výšku nad podlahou, podlaží, označení, název, stav, variantu ani pohledy výkresu (ty se
// mění bez úpravy obsahu a aktualizace je ponechá).
import { cabinetBody } from '../cabinet/body.ts';
import { uncutBoard } from '../cabinet/plinth-cut.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { isDerivedCutout } from '../cutout/types.ts';
import type { Id } from '../ids/index.ts';
import { betweenOf, faceOf, slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { fingerprint } from '../standards/fingerprint.ts';
import type { Worktop } from '../worktop/types.ts';
import { assemblyPieces, hostedIn, worktopsOn } from './pack.ts';

/** Uložení předmětu bez id hostitele (kopie má jiné); `ref` = kus sestavy podle polohy. */
function mountBody(it: Item, ref: (id: Id | undefined) => string) {
  const slot = slotOf(it);
  if (slot) return { ...slot, cabinetId: ref(slot.cabinetId) };
  const b = betweenOf(it);
  if (b) return { ...b, cabinets: b.cabinets.map((id) => ref(id ?? undefined)) };
  const f = faceOf(it);
  if (!f || 'wall' in f.host) return undefined;
  const host =
    'board' in f.host
      ? [ref(f.host.board[0]), f.host.board[1]]
      : 'behind' in f.host
        ? ['stena', ref(f.host.behind)]
        : ['deska', ref(f.host.cabinet)];
  return { ...f, host };
}

/** Spotřebiče a kusy v přihrádkách a na plochách hostitelů `ids` (typ, uložení, parametry), bez pořadí. */
function hosted(m: Model, ids: ReadonlySet<Id>, ref: (id: Id | undefined) => string = () => ''): string[] {
  return hostedIn(m, ids)
    .map((id) => m.items[id])
    .map((it) => (it ? fingerprint([it.typeId, mountBody(it, ref), it.params, it.mirrored]) : ''))
    .sort();
}

/** Pracovní deska sestavy: nastavení a ruční výřezy v soustavě její první skříňky (výřezy předmětů se dopočtou). */
function worktopBody(m: Model, w: Worktop, first: Cabinet, ref: (id: Id | undefined) => string): string {
  const own = m.cabinets[w.cabinetIds[0] ?? ''] ?? first;
  const cutouts = (w.cutouts ?? [])
    .filter((c) => !isDerivedCutout(c))
    .map(({ id: _i, x, y, angle, ...c }) => {
      return { ...c, ...relative({ position: { x, y }, angle, elevation: own.elevation }, own) };
    });
  return fingerprint([
    w.cabinetIds.map(ref),
    [w.thickness, w.overhang, w.joints, w.materialId, w.corners],
    (w.junctions ?? []).map((j) => ({ ...j, cabinetId: ref(j.cabinetId) })),
    cutouts,
  ]);
}

/**
 * Zaokrouhlení na mm. Hranice není na půlkách: míry po 0,5 mm jsou v nábytku běžné a po otočení sestavy se liší
 * o miliontiny, takže by hranici překlápěly (fronta-nalezu-2 A5b-2, falešné „Upraveno“).
 */
const round = (n: number) => Math.round(n + 0.13);

/** Obsah skříně; výřezy a zkrácení boků pro společný sokl se dopočítají z okolí, úprava to není. */
const bodyOf = (c: Cabinet) => ({ ...cabinetBody(c), boards: c.boards.map(uncutBoard) });

type Pose = Pick<Cabinet, 'position' | 'angle' | 'elevation'>;

/** Poloha kusu vůči prvnímu kusu sestavy (v jeho soustavě, mm a stupně). */
function relative(c: Pose, first: Pose) {
  const a = (-first.angle * Math.PI) / 180;
  const [x, y] = [c.position.x - first.position.x, c.position.y - first.position.y];
  return {
    x: round(x * Math.cos(a) - y * Math.sin(a)),
    y: round(x * Math.sin(a) + y * Math.cos(a)),
    z: round(c.elevation - first.elevation),
    // Až po zaokrouhlení: −0,0000001° je 0, ne 360.
    angle: ((round(c.angle - first.angle) % 360) + 360) % 360,
  };
}

const derived = (b: Board) => !b.locked && !!b.gen?.startsWith('shared:plinth');

/** Dopočtený dílec společného soklu bez rozměrů, polohy a pokosu (materiál, výřezy a hrany zůstanou). */
function trim(b: Board): string {
  const { id: _i, gen: _g, name: _n, orientation: _o, x: _x, y: _y, z: _z, ...rest } = b;
  const { length: _l, width: _w, miter: _m, ...own } = rest;
  return fingerprint(own);
}

/**
 * Kus sestavy v otisku. Společný sokl se dopočítává z kusů a z okolí (pokos v rohu s jinou linkou, vratka jen
 * mimo zeď – navrh-nozky S7), takže jeho rozměry a poloha úpravou nejsou; platí jeho nastavení a ruční dílce.
 */
function piece(c: Cabinet, first: Cabinet, ref: (id: Id | undefined) => string): string {
  const s = c.shared;
  // Vazba na sestavu a krajní kusy má v kopii jiná id – v otisku jsou podle polohy.
  const shared = s && { shared: { ...s, assemblyId: '', from: ref(s.from), to: ref(s.to) } };
  const body = { ...bodyOf(c), ...shared };
  if (s?.kind !== 'plinth') return fingerprint([body, relative(c, first)]);
  const own = c.boards.filter((b) => !derived(b));
  const auto = [...new Set(c.boards.filter(derived).map(trim))].sort();
  return fingerprint([{ ...body, boards: own }, auto]);
}

/** Otisk obsahu atypu (skříň, stůl) nebo sestavy `id`; neznámé id = undefined. */
export function contentHash(m: Model, id: Id): string | undefined {
  const c = m.cabinets[id];
  if (c) return fingerprint([bodyOf(c), hosted(m, new Set([id]))]);
  const a = m.furnitureAssemblies[id];
  if (!a) return undefined;
  const pieces = assemblyPieces(m, a)
    .map((pid) => m.cabinets[pid])
    .filter((p): p is Cabinet => !!p);
  const first = pieces[0];
  if (!first) return fingerprint([]);
  const ids = new Set(pieces.map((p) => p.id));
  const ref = (pid: Id | undefined) => {
    const p = pieces.find((x) => x.id === pid);
    return p ? fingerprint(relative(p, first)) : '';
  };
  const parts = pieces.map((p) => piece(p, first, ref)).sort();
  const tops = worktopsOn(m, ids)
    .map((w) => m.worktops[w])
    .map((w) => (w ? worktopBody(m, w, first, ref) : ''))
    .sort();
  // Bez desky zůstává 0 jako dřív: dříve uložené sestavy se kvůli otisku neohlásí jako upravené.
  return fingerprint([
    parts,
    hosted(m, new Set([...ids, ...worktopsOn(m, ids)]), ref),
    tops.length ? tops : 0,
  ]);
}

/** Model s otiskem obsahu v odkazu atypu / sestavy `id` (po vložení, aktualizaci a uložení). */
export function withContentHash(m: Model, id: Id): Model {
  const hash = contentHash(m, id);
  if (hash === undefined) return m;
  const c = m.cabinets[id];
  if (c?.library)
    return { ...m, cabinets: { ...m.cabinets, [id]: { ...c, library: { ...c.library, hash } } } };
  const a = m.furnitureAssemblies[id];
  if (!a?.library) return m;
  const next = { ...a, library: { ...a.library, hash } };
  return { ...m, furnitureAssemblies: { ...m.furnitureAssemblies, [id]: next } };
}
