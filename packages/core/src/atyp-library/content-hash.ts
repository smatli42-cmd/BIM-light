// Otisk obsahu vložené kopie z knihovny nábytku (maketa docs/maketa-moje-atypy.md bod 9, A5b-2): krátký kód
// z dílců, přihrádek, čel a spotřebičů atypu (u sestavy i ze vzájemné polohy kusů). Ukládá se do odkazu
// při vložení, aktualizaci a uložení do knihovny; jiný otisk později = „Upraveno v projektu“. Neobsahuje
// polohu, natočení, výšku nad podlahou, podlaží, označení, název, stav, variantu ani pohledy výkresu (ty se
// mění bez úpravy obsahu a aktualizace je ponechá).
import { cabinetBody } from '../cabinet/body.ts';
import { uncutBoard } from '../cabinet/plinth-cut.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { fingerprint } from '../standards/fingerprint.ts';
import { assemblyPieces, hostedIn, worktopsOn } from './pack.ts';

/** Spotřebiče a kusy v přihrádkách skříní `ids` (typ, uchycení, parametry), bez pořadí. */
function hosted(m: Model, ids: ReadonlySet<Id>): string[] {
  return hostedIn(m, ids)
    .map((id) => m.items[id])
    .map((it) => (it ? fingerprint([it.typeId, it.mount, it.params, it.mirrored]) : ''))
    .sort();
}

const round = (n: number) => Math.round(n);

/** Obsah skříně; výřezy a zkrácení boků pro společný sokl se dopočítají z okolí, úprava to není. */
const bodyOf = (c: Cabinet) => ({ ...cabinetBody(c), boards: c.boards.map(uncutBoard) });

/** Poloha kusu vůči prvnímu kusu sestavy (v jeho soustavě, mm a stupně). */
function relative(c: Cabinet, first: Cabinet) {
  const a = (-first.angle * Math.PI) / 180;
  const [x, y] = [c.position.x - first.position.x, c.position.y - first.position.y];
  return {
    x: round(x * Math.cos(a) - y * Math.sin(a)),
    y: round(x * Math.sin(a) + y * Math.cos(a)),
    z: round(c.elevation - first.elevation),
    angle: round((((c.angle - first.angle) % 360) + 360) % 360),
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
function piece(c: Cabinet, first: Cabinet): string {
  const body = bodyOf(c);
  if (c.shared?.kind !== 'plinth') return fingerprint([body, relative(c, first)]);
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
  const parts = pieces.map((p) => piece(p, first)).sort();
  return fingerprint([parts, hosted(m, ids), worktopsOn(m, ids).length]);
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
