// Místo vedle vikýře v rovině hlavní střechy (nález z praxe 2026-12-28, vikýř přes celou délku valbové
// střechy): kam až sahá rovina podél okapu v hloubce vikýře – z toho největší šířka do hlášky a upozornění,
// že boční přesah střechy vikýře přechází přes nároží nebo úžlabí na sousední rovinu.
import { dot } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { insidePoly } from '../roof-frame/spec.ts';
import type { DormerGeometry } from './geometry.ts';
import type { Dormer } from './types.ts';

type Place = Pick<DormerGeometry, 'edge' | 'plane' | 's0' | 's1' | 'vf' | 'vHole' | 'vRidge'>;

/** Hloubky, ve kterých musí ležet rohy vikýře: líc čela (nejdál okap) a úžlabí. */
export const dormerDepths = (g: Place): [number, number] => [
  Math.max(g.vf, 0),
  Math.min(g.vHole, g.vRidge - 1),
];

/** Rozsah roviny podél okapu v hloubce v kolem středu čela; null = střed čela leží mimo rovinu. */
function spanAt(g: Place, v: number): [number, number] | null {
  const { edge, plane } = g;
  const pts = plane.polygon.map((q) => ({ s: dot(edge.d, q), v: dot(edge.n, q) - edge.c }));
  const mid = (g.s0 + g.s1) / 2;
  let [lo, hi] = [-Infinity, Infinity];
  pts.forEach((b, i) => {
    const a = pts.at(i - 1) ?? b;
    if (a.v > v === b.v > v) return;
    const s = a.s + ((b.s - a.s) * (v - a.v)) / (b.v - a.v);
    if (s <= mid) lo = Math.max(lo, s);
    else hi = Math.min(hi, s);
  });
  return Number.isFinite(lo) && Number.isFinite(hi) ? [lo, hi] : null;
}

/**
 * Největší šířka vikýře se středem čela na stejném místě (celé mm), nebo null. Roh přesně na nároží už do roviny
 * nepatří, proto o chlup méně – poradená šířka musí projít (zkušební stavby 3-1).
 */
export function maxDormerWidth(g: Place): number | null {
  const spans = dormerDepths(g).map((v) => spanAt(g, v));
  const mid = (g.s0 + g.s1) / 2;
  const half = Math.min(...spans.map((r) => (r ? Math.min(mid - r[0], r[1] - mid) : -1)));
  return half > 0 ? Math.floor(2 * half - 0.01) : null;
}

/** Upozornění: boční přesah střechy vikýře přechází přes nároží nebo úžlabí na sousední rovinu. */
export function sideOverhangNotes(model: Model, roof: Roof, d: Dormer, g: DormerGeometry): string[] {
  const v = dormerDepths(g)[1];
  const span = spanAt(g, v);
  if (!span) return [];
  const planes = roofGeometry(model, roof).planes.filter((p) => p.edge !== d.edge);
  const rooms = [
    { room: g.s0 - span[0], out: g.at(span[0] - 10, v) },
    { room: span[1] - g.s1, out: g.at(span[1] + 10, v) },
  ]
    .filter(({ room }) => room < d.settings.overhangSide - 1)
    .filter(({ out }) => planes.some((p) => insidePoly(out, p.polygon)))
    .map(({ room }) => Math.max(0, Math.floor(room)));
  if (!rooms.length) return [];
  return [
    `Přesah střechy vikýře po straně přechází přes nároží nebo úžlabí hlavní střechy – vejde se nejvýš ` +
      `${Math.min(...rooms)} mm (zadáno ${d.settings.overhangSide} mm)`,
  ];
}
