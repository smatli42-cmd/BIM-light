// Odkazy dělení na hranice zón po změně zón (návrh dělení ploch Rozhodl Code 7, poučení z nálezu K5a-1 –
// odkazy na pořadí se jinak tiše posunou): na jednom místě – při každém zápisu povrchů místnosti – se
// hranice `zone:i` / `z<i>` přečíslují podle horních hran zón. Rozdělení zóny přidá hranici (indexy nad ní
// +1), sloučení ji odebere: konec čáry se naváže na další hranici za ní, strana v podpisu dílu se vypustí.
// Při stejném počtu zón se posunutá hranice pozná podle toho, že mezi hranicemi, které zůstaly na své výšce,
// jí odpovídá právě jedna nová; jinak jedna hranice zmizela a jiná přibyla (fronta R1208-7).
import { zonesFor } from '../covering/zones.ts';
import type { CoveringZone, RoomCoverings } from '../covering/types.ts';
import type { Room } from '../room/types.ts';
import { parseFaceKey } from './room.ts';
import type { SurfaceDivision } from './types.ts';

/** Starý index hranice → nový (null = hranice zmizela); null celé = beze změny. */
export function boundaryMap(
  before: readonly CoveringZone[],
  after: readonly CoveringZone[],
): ((i: number) => number | null) | null {
  const a = before.map((z) => z.top);
  const b = after.map((z) => z.top);
  const out = new Map<number, number>();
  let j = 0;
  a.forEach((top, i) => {
    if (top === null) return;
    const k = b.findIndex((x, n) => n >= j && x !== null && Math.abs(x - top) <= 0.5);
    if (k >= 0) {
      out.set(i, k);
      j = k + 1;
    }
  });
  if (a.length === b.length) {
    pairMoved(a, b, out);
    if (a.every((top, i) => top === null || out.get(i) === i)) return null;
  }
  return (i) => out.get(i) ?? null;
}

type Tops = readonly (number | null)[];

/** Mezi hranicemi na své výšce (`out`) spáruje posunuté po pořadí, je-li jich tam před změnou i po ní stejně. */
function pairMoved(a: Tops, b: Tops, out: Map<number, number>): void {
  const kept = [...out, [a.length, b.length] as const];
  const inside = (tops: Tops, from: number, to: number) =>
    tops.flatMap((top, i) => (i > from && i < to && top !== null ? [i] : []));
  let [i0, k0] = [-1, -1];
  for (const [i1, k1] of kept) {
    const [old, now] = [inside(a, i0, i1), inside(b, k0, k1)];
    if (old.length === now.length) old.forEach((i, n) => out.set(i, now[n] as number));
    [i0, k0] = [i1, k1];
  }
}

/** Dělení s přečíslovanými odkazy na hranice zón. */
export function remapDivision(
  d: SurfaceDivision,
  map: (i: number) => number | null,
  count: number,
): SurfaceDivision {
  const end = (ref: string, step: 1 | -1): string => {
    if (!ref.startsWith('zone:')) return ref;
    for (let i = Number(ref.slice(5)); i >= 0 && i < count; i += step) {
      const k = map(i);
      if (k !== null) return `zone:${k}`;
    }
    return 'edge';
  };
  const dividers = d.dividers.map((x) => ({ ...x, ends: [end(x.ends[0], -1), end(x.ends[1], 1)] as const }));
  const term = (t: string): string[] => {
    const m = /^z(\d+)([+-])$/.exec(t);
    if (!m) return [t];
    const k = map(Number(m[1]));
    return k === null ? [] : [`z${k}${m[2]}`];
  };
  const parts = d.parts.map((p) => ({
    ...p,
    cells: p.cells.map((sig) => sig.split(' ').filter(Boolean).flatMap(term).sort().join(' ')),
  }));
  return { dividers, parts };
}

/** Povrchy `next` místnosti `room` s dělením přečíslovaným podle změny zón. */
export function remapDivisionZones(room: Room, next: RoomCoverings): RoomCoverings {
  const divs = next.divisions;
  if (!divs) return next;
  const after: Room = { ...room, coverings: next };
  let changed = false;
  const out = Object.fromEntries(
    Object.entries(divs).map(([key, d]) => {
      const f = parseFaceKey(key);
      if (!f || !Array.isArray(d?.dividers) || !Array.isArray(d?.parts)) return [key, d];
      const old = zonesFor(room, f.wallId, f.side);
      const map = boundaryMap(old, zonesFor(after, f.wallId, f.side));
      if (!map) return [key, d];
      changed = true;
      return [key, remapDivision(d, map, old.length)];
    }),
  );
  return changed ? { ...next, divisions: out } : next;
}
