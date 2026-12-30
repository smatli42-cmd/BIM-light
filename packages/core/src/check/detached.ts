// Kontrola modelu: stěny zapsané jako napojené, které se rozešly (návrhy 12-30, A13). Vydání 2 mohlo při posunu dvou
// stěn najednou roh roztrhnout a uložená mezera se sama nezavře. Kontrola ji jen ohlásí.
import {
  cross,
  dist,
  dot,
  endPoint,
  nearestOnPath,
  sub,
  tangentAt,
  pointAt,
  norm,
} from '../geometry/index.ts';
import type { Path, Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ConnectionSide } from '../relation/types.ts';
import { typeToEnd, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { apart, beside } from './unconnected.ts';
import type { Body, CheckIssue } from './walls.ts';

/** Mezera do této meze (mm) je zaokrouhlení, ne rozešlý roh. */
const TOUCH = 1;

/** Směr stěny v místě `t` (0–1); na koncích tečna konce. */
function directionAt(path: Path, t: number): Vec2 {
  if (path.kind === 'line' || t <= 0) return tangentAt(path, 'start');
  if (t >= 1) return tangentAt(path, 'end');
  return norm(sub(pointAt(path, Math.min(1, t + 1e-4)), pointAt(path, Math.max(0, t - 1e-4))));
}

/** Vzdálenost bodu od těla stěny (mm): konec opřený o líc nebo uvnitř tloušťky má 0. */
function toBody(m: Model, w: Wall, p: Vec2): number {
  const { point, t } = nearestOnPath(w.path, p);
  const d = directionAt(w.path, t);
  const { ref, opp } = wallSection(m, w, undefined, t).faces;
  const side = cross(d, sub(p, point));
  const across = Math.max(0, Math.min(ref, opp) - side, side - Math.max(ref, opp));
  return Math.hypot(across, dot(d, sub(p, point)));
}

/** Mezera mezi napojenými stěnami a její místo; null = dotýkají se, nebo jde o křížení. */
function gap(m: Model, a: Wall, sa: ConnectionSide, b: Wall, sb: ConnectionSide) {
  const [ea, eb] = [typeToEnd(sa.at), typeToEnd(sb.at)];
  const pa = ea && endPoint(a.path, ea);
  const pb = eb && endPoint(b.path, eb);
  const reach = Math.min(pa ? toBody(m, b, pa) : Infinity, pb ? toBody(m, a, pb) : Infinity);
  const at = pa ?? pb;
  if (!at || reach <= TOUCH) return null;
  return { at, size: pa && pb ? dist(pa, pb) : reach };
}

/** Bouraná stěna, stěna vikýře (styk řeší vikýř) a stěna z obrysu se neposuzují. */
const judged = (w: Wall) => w.status !== 'demolished' && !w.generator && !w.outline;

export function detached(m: Model, all: readonly Body[]): CheckIssue[] {
  const bodies = new Map<Id, Body>(all.filter((b) => judged(b.wall)).map((b) => [b.wall.id, b]));
  return Object.values(m.relations).flatMap((c): CheckIssue[] => {
    if (c.kind !== 'wall-connection' || c.noJoin) return [];
    const [a, b] = [bodies.get(c.relating.wallId), bodies.get(c.related.wallId)];
    if (!a || !b || apart(m, a.wall, b.wall) || beside(a, b)) return [];
    const g = gap(m, a.wall, c.relating, b.wall, c.related);
    if (!g) return [];
    const message = `Stěny jsou napojené, ale nedotýkají se (${Math.round(g.size)} mm)`;
    return [{ kind: 'detached', wallIds: [a.wall.id, b.wall.id], at: g.at, message }];
  });
}
