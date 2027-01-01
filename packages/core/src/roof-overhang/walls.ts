// Napojení střechy na stěnu připojenou ke střeše (fronta-pripominek PR1209-3, 2026-12-10; Archicad oříznutí
// stěny střechou, Revit Attach Top): vrstvy „končí u stěny“ pod první vrstvou, která jde do přesahu (SDK,
// parozábrana), končí na vnitřním líci stěny pod hranou obrysu a nepokračují přes zeď ven; vršek stěny
// dojde ke spodní ploše té první vrstvy (wall-roof/faces.ts), takže po nich nad zdí nezůstane mezera.
// Odsazení vršku stěny je přídavek. Platí pro řez, pohled, 3D, výkaz i IFC.
import { dist, dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { readValue } from '../memo/read-value.ts';
import type { Model } from '../model/types.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import { roofGeometry } from '../roof/planes.ts';
import { roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { layerOverhang } from './layer-overhang.ts';

export interface RoofWallJunction {
  /** První vrstva odspodu, která jde do přesahu; vrstvy pod ní končí na vnitřním líci stěny. */
  readonly first: number;
  /** Hrana obrysu → vnitřní líc stěny pod ní, vzdálenost od referenční čáry hrany dovnitř (mm). */
  readonly inner: ReadonlyMap<number, number>;
  /** Stěny pod hranami – vršek dojde ke spodní ploše vrstvy `first`. */
  readonly walls: ReadonlySet<Id>;
}

/** Vnější líc stěny smí ležet uvnitř za referenční čárou hrany nejvýš o tolik (mm). */
const FACE_TOL = 50;
const PARALLEL = Math.sin((5 * Math.PI) / 180);

/**
 * Líce přímé stěny podél hrany (mm od referenční čáry dovnitř, ven záporně); stěna jinde null. Stěna je pod hranou,
 * když referenční čára leží v její tloušťce nebo u vnějšího líce (střecha na líci zateplení i na líci zdiva).
 */
export function edgeFaces(
  e: EdgeLine,
  wall: Wall,
  pts: readonly Vec2[],
): { readonly outer: number; readonly inner: number } | null {
  const p = wall.path;
  const len = dist(p.start, p.end);
  if (p.kind !== 'line' || len < 1) return null;
  const along = { x: (p.end.x - p.start.x) / len, y: (p.end.y - p.start.y) / len };
  if (Math.abs(dot(along, e.n)) > PARALLEL) return null;
  const s = pts.map((q) => dot(e.n, q) - e.c);
  const [outer, inner] = [Math.min(...s), Math.max(...s)];
  if (outer > FACE_TOL || inner <= FACE_TOL) return null;
  const t = pts.map((q) => dot(sub(q, e.a), e.d));
  if (Math.max(...t) < 1 || Math.min(...t) > dist(e.a, e.b) - 1) return null;
  return { outer, inner };
}

const cache = new WeakMap<Model, Map<Id, RoofWallJunction | null>>();

/**
 * Stěny připojené ke střeše vrškem pod hranami obrysu; null = žádné (jednovrstvá skladba, nic pod hranou). Střecha
 * závisí jen na lících těchto stěn, ne na všech stěnách domu – proto se čte jako mezivýsledek (memo/read-value.ts).
 */
export function roofWallJunction(model: Model, roof: Roof): RoofWallJunction | null {
  const j = readValue(model, `roofWallJunction/${roof.id}`, (m) => {
    const own = known(m, roof);
    return own && { first: own.first, inner: [...own.inner], walls: [...own.walls] };
  });
  return j && { first: j.first, inner: new Map(j.inner), walls: new Set(j.walls) };
}

function known(model: Model, roof: Roof): RoofWallJunction | null {
  let byRoof = cache.get(model);
  if (!byRoof) cache.set(model, (byRoof = new Map()));
  if (!byRoof.has(roof.id)) byRoof.set(roof.id, junction(model, roof));
  return byRoof.get(roof.id) ?? null;
}

function junction(model: Model, roof: Roof): RoofWallJunction | null {
  if (roof.joinRoof) return null;
  const layers = roofLayers(model, roof);
  const first = layers.findIndex((_, i) => layerOverhang(layers, i, model.materials) !== 'stop');
  if (first <= 0) return null;
  const edges = roofGeometry(model, roof).edges;
  const inner = new Map<number, number>();
  const walls = new Set<Id>();
  for (const w of allWalls(model)) {
    if (w.roofAttach?.roofId !== roof.id) continue;
    const pts = wallFootprint(model, w);
    edges.forEach((e, i) => {
      const d = edgeFaces(e, w, pts)?.inner ?? null;
      // Víc stěn pod jednou hranou: rovina ořezu je jedna na hranu – vnitřní líc nejtenčí stěny.
      if (d === null) return;
      walls.add(w.id);
      inner.set(i, Math.min(d, inner.get(i) ?? Infinity));
    });
  }
  return walls.size ? { first, inner, walls } : null;
}
