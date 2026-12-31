// Nová čísla místností podlaží v řadě (návrhy 30. 12., A15; Archicad Číslování zón): po řádcích zleva shora,
// nejdřív místnosti nového stavu, za nimi varianty a nakonec bourané – řada, která zůstane, nemá mezery.
import { maxOf, minOf } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRoomGeometry, allRooms, storeyNumber } from './queries.ts';
import type { Room } from './types.ts';

export interface RoomNumbering {
  readonly room: Room;
  readonly number: string;
}

interface Box {
  readonly room: Room;
  readonly left: number;
  readonly top: number;
  readonly bottom: number;
}

function boxOf(room: Room, outline: readonly { x: number; y: number }[]): Box {
  const pts = outline.length ? outline : [room.seed];
  const ys = pts.map((p) => p.y);
  return { room, left: minOf(pts.map((p) => p.x)), top: maxOf(ys), bottom: minOf(ys) };
}

/** Po řádcích: řádek začíná nejvyšší místností a patří do něj každá, která začíná nad její polovinou. */
function byRows(boxes: readonly Box[]): Room[] {
  const out: Room[] = [];
  let rest = [...boxes].sort((a, b) => b.top - a.top || a.left - b.left);
  while (rest.length) {
    const first = rest[0] as Box;
    const middle = (first.top + first.bottom) / 2;
    const inRow = (b: Box) => b === first || b.top > middle;
    out.push(
      ...rest
        .filter(inRow)
        .sort((a, b) => a.left - b.left || b.top - a.top)
        .map((b) => b.room),
    );
    rest = rest.filter((b) => !inRow(b));
  }
  return out;
}

const turn = (r: Room) => (r.status === 'demolished' ? 2 : r.variant.kind === 'main' ? 0 : 1);

/** První číslo řady, když ho uživatel nezadá: „1.01“ v 1.NP. */
export const firstRoomNumber = (model: Model, storeyId: Id): string => `${storeyNumber(model, storeyId)}.01`;

/** Dá se od textu číslovat? Musí končit číslicí („1.10“, „101“, „1A.01“). */
export const canStartNumbers = (start: string): boolean => /\d$/.test(start.trim());

/** Čísla místností podlaží od `start`; číslo obsazené na jiném podlaží se přeskočí. */
export function renumberedRooms(model: Model, storeyId: Id, start: string): RoomNumbering[] {
  const [, prefix = '', digits = '1'] = /^(.*?)(\d{1,9})$/.exec(start.trim()) ?? [];
  const taken = new Set(allRooms(model).flatMap((r) => (r.storeyId === storeyId ? [] : [r.number])));
  const boxes = [...allRoomGeometry(model, storeyId)].map(([id, g]) =>
    boxOf(model.rooms[id] as Room, g.outline),
  );
  const ordered = [0, 1, 2].flatMap((k) => byRows(boxes.filter((b) => turn(b.room) === k)));
  let next = Number(digits);
  const free = (): string => {
    const n = prefix + String(next++).padStart(digits.length, '0');
    return taken.has(n) ? free() : n;
  };
  return ordered.map((room) => ({ room, number: free() }));
}
