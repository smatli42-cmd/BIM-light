// Napojení pasů v pracovním modelu (strips.ts): vztahy stěn přenesené na kusy pasů, kterých se styk týká.
import { carrierOf, endPoint, intersectNearest, pointAt } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt } from '../opening/along.ts';
import type { ConnectionType, WallConnection } from '../relation/types.ts';
import { allConnections } from '../wall/queries.ts';
import { freeJoins } from './free-joins.ts';
import type { StripAt } from './strips.ts';

/** Id pracovní stěny kusu; pas s jedním kusem má jen své. */
export const stripKey = (s: StripAt, k: number) =>
  `footing:${s.input.id}${s.pieces.length > 1 ? `:${k}` : ''}`;

interface Contact {
  readonly strip: StripAt;
  readonly at: ConnectionType;
}

/** Místo styku na čáře středu pasu `a` (mm): konec napojeného pasu, u kříže průsečík. */
function contactAt(a: StripAt, b: Contact): number {
  const [own, other] = [a.input.base.path, b.strip.input.base.path];
  const end = b.at === 'ATSTART' ? 'start' : b.at === 'ATEND' ? 'end' : null;
  const mid = pointAt(own, 0.5);
  const p = end ? endPoint(other, end) : intersectNearest(carrierOf(own), carrierOf(other), mid);
  return lengthAt(own, p ?? mid);
}

/** Pracovní stěna kusu, kterého se styk týká. */
function contactKey(a: Contact, b: Contact): Id {
  const { pieces } = a.strip;
  if (pieces.length < 2 || a.at === 'ATSTART') return stripKey(a.strip, 0);
  if (a.at === 'ATEND') return stripKey(a.strip, pieces.length - 1);
  const s = contactAt(a.strip, b);
  return stripKey(
    a.strip,
    Math.max(
      0,
      pieces.findIndex((p) => s < p.to),
    ),
  );
}

const joined = (id: Id, a: Contact, b: Contact): WallConnection => ({
  id,
  kind: 'wall-connection',
  relating: { wallId: contactKey(a, b), at: a.at },
  related: { wallId: contactKey(b, a), at: b.at },
});

/** Napojení stěn přenesená na jejich základy (styl rohu stěny se nepřenáší, pas se vždy spojí) a volné pasy. */
export function stripRelations(m: Model, strips: readonly StripAt[]): Record<Id, WallConnection> {
  const byWall = new Map(strips.flatMap((s) => (s.input.wall ? [[s.input.wall.id, s] as const] : [])));
  const byId = new Map(strips.map((s) => [s.input.id, s]));
  const out: Record<Id, WallConnection> = {};
  const put = (id: Id, a: StripAt | undefined, b: StripAt | undefined, at: readonly ConnectionType[]) => {
    const [x, y] = at;
    if (a && b && x && y) out[id] = joined(id, { strip: a, at: x }, { strip: b, at: y });
  };
  for (const c of allConnections(m))
    if (!c.noJoin)
      put(c.id, byWall.get(c.relating.wallId), byWall.get(c.related.wallId), [c.relating.at, c.related.at]);
  for (const j of freeJoins(strips.map((s) => s.input)))
    put(j.id, byId.get(j.relating.id), byId.get(j.related.id), [j.relating.at, j.related.at]);
  return out;
}
