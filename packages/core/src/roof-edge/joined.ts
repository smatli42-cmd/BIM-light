// Hrany střechy vikýře u hlavní střechy (nález ze skutečného projektu 1. 1. 2027): napojená hrana není volná, čelní
// prkno ani žlab na ní nejsou; boční prkno leží jen nad krytinou hlavní střechy. Jen výpočet.
import type { Model } from '../model/types.ts';
import { faceAt, roofJoinPair } from '../roof/join.ts';
import type { RoofLine } from '../roof/lines.ts';
import type { OverlapPair } from '../roof/overlap-cut.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';

/** Leží hrana na okraji, kterým se střecha vikýře napojuje na hlavní střechu? */
export function onJoinedEdge(roof: Roof, geo: RoofGeometry, { a, b }: RoofLine): boolean {
  const e = roof.joinRoof && geo.edges[roof.joinRoof.edge];
  return !!e && [a, b].every((p) => Math.abs(e.n.x * p.x + e.n.y * p.y - e.c + e.overhang) < 1);
}

/** Všude; rovina hlavní střechy pod vikýřem sahá pod celou délku jeho boku. */
const ALL = { n: { x: 0, y: 0 }, c: -1 };

/** Krytina hlavní střechy, pod kterou boky vikýře nesahají (stejný zápis jako přesah nad nižší rovinou). */
export function joinedPairs(model: Model, roof: Roof): readonly OverlapPair[] {
  const j = roofJoinPair(model, roof);
  if (!j) return [];
  // Vikýř na hřeben se spojuje s protější rovinou, leží ale na té svojí.
  const { n, k } = faceAt({ geo: j.main.geo, plane: j.under ?? j.main.plane }, j.main.top);
  const top = { a: -n.x / n.z, b: -n.y / n.z, c: k / n.z };
  return [{ plane: j.dormer.plane, beyond: ALL, under: [], top, end: null, own: top, strip: null }];
}
