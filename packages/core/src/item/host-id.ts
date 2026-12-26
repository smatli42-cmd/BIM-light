// Hostitel uloženého kusu (skříň nebo pracovní deska) podle uložení v přihrádce, na ploše nebo mezi skříněmi.
import type { Id } from '../ids/index.ts';
import { faceHostIds, faceOf, slotOf, type FaceHost, type ItemMount } from './mount-types.ts';
import type { Item } from './types.ts';

/**
 * Kus nábytku, ke kterému uložený předmět patří: skříň přihrádky, dílce nebo stěny za ní, pracovní deska. Předmět
 * na stěně bez nábytku a mezi dvěma skříněmi nepatří k žádnému kusu sám.
 */
export function itemHostId(it: Item): Id | undefined {
  const s = slotOf(it);
  if (s) return s.cabinetId;
  const f = faceOf(it);
  if (!f) return undefined;
  const ids = faceHostIds(f.host);
  return ids.worktop ?? ids.cabinet;
}

/** Patří předmět ke kusům `ids`? Panel mezi skříněmi jen k oběma najednou. */
export function isHostedBy(it: Item, ids: ReadonlySet<Id>): boolean {
  if (it.mount?.kind === 'between') return it.mount.cabinets.every((id) => !!id && ids.has(id));
  return ids.has(itemHostId(it) ?? '');
}

/** Všechny kusy, na kterých uložení závisí (mezi skříněmi obě). */
export function mountHostIds(m: ItemMount): Id[] {
  if (m.kind === 'slot') return [m.cabinetId];
  if (m.kind === 'between') return m.cabinets.filter((id): id is Id => !!id);
  return Object.values(faceHostIds(m.host));
}

const mappedHost = (h: FaceHost, to: (id: Id) => Id): FaceHost => {
  if ('board' in h) return { board: [to(h.board[0]), h.board[1]] };
  if ('wall' in h) return { ...h, wall: to(h.wall) };
  if ('behind' in h) return { behind: to(h.behind) };
  return { worktop: to(h.worktop), ...(h.cabinet && { cabinet: to(h.cabinet) }) };
};

/** Uložení na jiných kusech (kopie, nová verze atypu): každé id hostitele převede `to`. */
export function mapMount(m: ItemMount, to: (id: Id) => Id): ItemMount {
  if (m.kind === 'slot') return { ...m, cabinetId: to(m.cabinetId) };
  if (m.kind === 'between') {
    const [a, b] = m.cabinets;
    return { ...m, cabinets: [a && to(a), b && to(b)] };
  }
  return { ...m, host: mappedHost(m.host, to) };
}
