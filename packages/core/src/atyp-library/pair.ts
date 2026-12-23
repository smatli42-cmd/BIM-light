// Párování kusů dvou verzí atypu z knihovny (okno „Co se změní“, přenos popisek a kót při aktualizaci): stejný
// název, přednostně se stejným obsahem, pak se stejnou šířkou, pak v pořadí. Každý kus má nejvýš jeden protějšek –
// v lince se skříně běžně jmenují stejně.
import { cabinetBox } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { fingerprint } from '../standards/fingerprint.ts';

const width = (c: Cabinet) => Math.round(cabinetBox(c).dx);
const body = (c: Cabinet) =>
  fingerprint([width(c), c.corpus, c.spaces, c.fronts, c.sliding, c.table, c.boards.length, c.kind]);

/** Protějšky: kus z `lib` → kus z `now` (kus bez protějšku v mapě není). */
export function pairPieces(now: readonly Cabinet[], lib: readonly Cabinet[]): Map<Cabinet, Cabinet> {
  const out = new Map<Cabinet, Cabinet>();
  const free = new Set(now);
  for (const like of [body, width, () => '']) {
    for (const c of lib) {
      if (out.has(c)) continue;
      const o = [...free].find((x) => x.name === c.name && like(x) === like(c));
      if (!o) continue;
      out.set(c, o);
      free.delete(o);
    }
  }
  return out;
}
