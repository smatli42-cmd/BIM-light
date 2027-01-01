// Napojení čela a bočnic vikýře (etapa 1, základ 24): vnější rohy jsou uložené vztahy ATSTART / ATEND jako
// u běžného rohu stěn, takže vrstvy v rohu řeší společné napojení podle priorit (izolace na izolaci, omítka
// přes roh). Generátor napojení doplní, když chybí; uživatel ho může změnit (styl rohu) nebo zrušit.
import { dist } from '../geometry/index.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putRelations, removeRelations } from '../model/update.ts';
import type { ConnectionType, WallConnection } from '../relation/types.ts';
import { connectionsOf } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';

interface Corner {
  readonly cheekId: Id;
  readonly cheekAt: ConnectionType;
  readonly frontAt: ConnectionType;
}

const linked = (m: Model, a: Id, b: Id) =>
  connectionsOf(m, a).some((c) => c.relating.wallId === b || c.related.wallId === b);

/** Dál od sebe (mm) už konce roh netvoří: bok nebo čelo někdo rozdělil a díl generátoru v rohu nekončí. */
const CORNER = 500;

/** Potkávají se konce stěn v rohu? Napojení konců daleko od sebe by stěně rozbilo tvar. */
function meets(m: Model, front: Id, c: Corner): boolean {
  const end = (id: Id, at: ConnectionType) =>
    (m.elements[id] as Wall).path[at === 'ATSTART' ? 'start' : 'end'];
  return dist(end(front, c.frontAt), end(c.cheekId, c.cheekAt)) < CORNER;
}

/** Doplní napojení rohů čela s bočnicemi (bočnice A končí na začátku čela, bočnice B začíná na konci). */
export function withCornerJoins(
  m: Model,
  ids: { front?: Id | undefined; cheekA?: Id | undefined; cheekB?: Id | undefined },
  newId: IdGenerator,
): Model {
  const front = ids.front;
  if (!front || m.elements[front]?.category !== 'wall') return m;
  const corners: Corner[] = [];
  if (ids.cheekA) corners.push({ cheekId: ids.cheekA, cheekAt: 'ATEND', frontAt: 'ATSTART' });
  if (ids.cheekB) corners.push({ cheekId: ids.cheekB, cheekAt: 'ATSTART', frontAt: 'ATEND' });
  const rels: WallConnection[] = corners
    .filter((c) => m.elements[c.cheekId]?.category === 'wall' && !linked(m, front, c.cheekId))
    .filter((c) => meets(m, front, c))
    .map((c) => ({
      id: newId(),
      kind: 'wall-connection',
      relating: { wallId: front, at: c.frontAt },
      related: { wallId: c.cheekId, at: c.cheekAt },
    }));
  return rels.length ? putRelations(m, rels) : m;
}

/** Odebere napojení stěn, které zanikly (díly smazaného vikýře). */
export function withoutJoinsOf(m: Model, wallIds: readonly Id[]): Model {
  const ids = wallIds.flatMap((id) => connectionsOf(m, id).map((c) => c.id));
  return ids.length ? removeRelations(m, ids) : m;
}
