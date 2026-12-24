// Půdorys pásu tělesa bez třísek a ostnů po rozdílu mnohoúhelníků (RD-104, covering/clean-ring.ts).
import type { MultiPolygon, Ring } from 'polygon-clipping';
import { cleanRing } from '../covering/clean-ring.ts';

function clean(r: Ring): Ring | null {
  const pts = r.slice(0, -1).map(([x, y]) => ({ x, y }));
  const out = cleanRing(pts);
  if (!out || out === pts) return out && r;
  return [...out, out[0] as (typeof pts)[number]].map((p) => [p.x, p.y]);
}

/** Tvar bez třísek a ostnů; čisté obrysy se nemění. */
export const cleanShape = (shape: MultiPolygon): MultiPolygon =>
  shape.flatMap((poly) => {
    const [outer, ...holes] = poly.map(clean);
    return outer ? [[outer, ...holes.filter((h): h is Ring => !!h)]] : [];
  });
