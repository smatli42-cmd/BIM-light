// Rovina střešního okna po úpravě obrysu střechy (návrh střešních oken, Rozhodl Code 1; jako přesun otvoru
// ve stěně): okno je uložené číslem hrany obrysu a polohou s od jejího začátku. Když se obrys přečísluje
// (jiný počáteční bod, vložený nebo smazaný bod), najde se hrana se stejným směrem okapu na téže přímce,
// na které leží střed okna, a s se přepočítá od jejího začátku. Bez takové hrany zůstane uložené číslo.
import { dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Roof } from '../roof/types.ts';
import type { RoofOpeningPlace } from '../slab-opening/types.ts';

const TOL = 1;

interface Line {
  a: Vec2;
  d: Vec2;
  len: number;
}

function lineOf(outline: readonly Vec2[], i: number): Line | null {
  const a = outline[i];
  const b = outline[(i + 1) % outline.length];
  if (!a || !b) return null;
  const v = sub(b, a);
  return { a, d: norm(v), len: Math.hypot(v.x, v.y) };
}

/** Poloha okna v novém obrysu (stejná hodnota, když se hrana nezměnila nebo náhrada není). */
export function rehostRoofPlace(old: Roof, next: Roof, p: RoofOpeningPlace): RoofOpeningPlace {
  const was = lineOf(old.outline, p.edge);
  if (!was) return p;
  const mid = { x: was.a.x + was.d.x * p.s, y: was.a.y + was.d.y * p.s };
  const hit = next.outline.findIndex((_, j) => {
    const l = lineOf(next.outline, j);
    if (!l || dot(l.d, was.d) < 1 - 1e-9) return false;
    const r = sub(mid, l.a);
    const along = dot(r, l.d);
    return Math.abs(r.x * l.d.y - r.y * l.d.x) <= TOL && along >= -TOL && along <= l.len + TOL;
  });
  const l = hit >= 0 ? lineOf(next.outline, hit) : null;
  if (!l) return p;
  const s = dot(sub(mid, l.a), l.d);
  return hit === p.edge && Math.abs(s - p.s) < 1e-9 ? p : { ...p, edge: hit, s };
}
