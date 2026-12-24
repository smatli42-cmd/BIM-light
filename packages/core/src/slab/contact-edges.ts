// Hrany desky podle dotyku se stěnami (návrh deska-sleduje-stěny 3.2 bod 4): obrys se rozdělí na hrany –
// úsečka podél přímé stěny je jedna hrana, řada tětiv podél obloukové stěny je jedna oblouková hrana – a každá
// hrana dostane vazbu na stěnu, které se dotýká. Odpojené hrany (zámek, základ 16) zůstanou odpojené.
import { cross, dist, dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import {
  betterHit,
  CONTACT_TOL,
  enoughOverlap,
  sameLine,
  segmentHits,
  segmentLink,
  verticalWalls,
  type Hit,
} from './contact.ts';
import { detachedSegments, linkedWalls, mergeFree } from './edge-path.ts';
import type { Slab, SlabEdge } from './types.ts';

/** Leží úsečka P→Q na odpojené úsečce (stejná přímka, překryv)? */
function onDetached(p: Vec2, q: Vec2, detached: readonly [Vec2, Vec2][]): boolean {
  return detached.some(([a, b]) => {
    const l = dist(a, b);
    if (l < CONTACT_TOL) return false;
    const u = norm(sub(b, a));
    const off = (x: Vec2) => Math.abs(cross(u, sub(x, a)));
    if (off(p) > CONTACT_TOL || off(q) > CONTACT_TOL) return false;
    const [tp, tq] = [dot(sub(p, a), u), dot(sub(q, a), u)];
    return Math.min(Math.max(tp, tq), l) - Math.max(Math.min(tp, tq), 0) > CONTACT_TOL;
  });
}

type Seg = { readonly p: Vec2; readonly q: Vec2; readonly hits: readonly Hit[] | null };

const bestArc = (hits: readonly Hit[] | null, only?: ReadonlySet<Id>): Hit | undefined =>
  hits?.filter((h) => h.arc && (!only || only.has(h.wall.id))).sort(betterHit)[0];

const arcHit = (seg: Seg, arc: Hit): Hit | undefined =>
  seg.hits?.find((h) => h.wall.id === arc.wall.id && sameLine(h, arc));

/** Řada tětiv za sebou podél téže obloukové stěny od úsečky `i`: počet úseček, nebo 0. */
function arcRun(segs: readonly Seg[], i: number, arc: Hit): number {
  let j = i;
  let overlap = 0;
  let length = 0;
  for (; j < segs.length; j++) {
    const seg = segs[j] as Seg;
    const h = arcHit(seg, arc);
    if (!h) break;
    overlap += h.overlap;
    length += dist(seg.p, seg.q);
  }
  return enoughOverlap(overlap, length) ? j - i : 0;
}

/**
 * Hrany obrysu `outline` desky `s` s vazbami podle dotyku. `detached` = úsečky, které uživatel odpojil
 * (z dřívějšího obrysu, případně posunuté s deskou); hrana na nich zůstane odpojená. `only` = vazbu zakládá
 * jen dotyk těchto stěn (dotyk od nové / změněné stěny); hrana nese i stěny za nimi na téže čáře. `walls` =
 * stěny, které se berou v úvahu (výchozí ty, které se desky svisle dotýkají).
 */
export function contactEdges(
  model: Model,
  s: Slab,
  outline: readonly Vec2[],
  detached: readonly [Vec2, Vec2][] = [],
  only?: ReadonlySet<Id>,
  walls = verticalWalls(model, s),
): SlabEdge[] {
  const n = outline.length;
  const segs: Seg[] = outline.map((p, i) => {
    const q = outline[(i + 1) % n] as Vec2;
    return { p, q, hits: onDetached(p, q, detached) ? null : segmentHits(model, s, walls, p, q) };
  });
  const edges: SlabEdge[] = [];
  for (let i = 0; i < n;) {
    const seg = segs[i] as Seg;
    if (!seg.hits) {
      edges.push({ detached: true });
      i++;
      continue;
    }
    const arc = bestArc(seg.hits, only);
    const run = arc ? arcRun(segs, i, arc) : 0;
    if (arc && run) {
      edges.push({ ...(run > 1 && { segments: run }), link: arc.link });
      i += run;
      continue;
    }
    const link = segmentLink(seg.hits, dist(seg.p, seg.q), only);
    edges.push(link ? { link } : {});
    i++;
  }
  return edges;
}

/**
 * Deska s vazbami hran určenými znovu dotykem (vytvoření, úprava tvaru, posun samotné desky). Vazba na
 * místnost zůstává (hrany se z ní počítají). `detached` výchozí = odpojené úsečky současného obrysu. `keep` =
 * stěny s předností (výchozí dosavadní): hrana, která se jich dál dotýká, na nich zůstane – jinak by plochá
 * střecha po posunu domu přešla z atik na stěny pod ní (RD-74).
 */
export function relinkByContact(
  model: Model,
  s: Slab,
  detached: readonly [Vec2, Vec2][] = detachedSegments(s),
  keep: ReadonlySet<Id> = linkedWalls(s),
): Slab {
  if (s.link) return s;
  const fresh = contactEdges(model, s, s.outline, detached);
  if (!keep.size) return { ...s, edges: fresh };
  return { ...s, edges: mergeFree(contactEdges(model, s, s.outline, detached, keep), fresh) };
}
