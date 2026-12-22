// Klín pod podestou na konci zabíhavého ramene a ramene po oblouku (fronta PS1209-1; rovná ramena
// `parts/body-landing.ts`, Rozhodl Code 167): spodní líc ramene pokračuje pod podestu do průsečíku se spodním
// lícem její desky. Zabíhavé rameno a oblouk do rovné podesty: rovina ve směru konce ramene; oblouk do zbytku
// vlastní zóny (vodorovná výseč za poslední hranou): šroubový podhled po výsečích.
import type { Vec3 } from '../covering/frame.ts';
import { add, dist, leftNormal, mid, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { StairLanding, StairRun } from './layout.ts';
import { kneeSec, landingAtPoint } from './parts/body-landing.ts';
import { p3, prism } from './prism.ts';

/** Stěny bez opakovaných vrcholů (klín končí hranou, ne plochou); stěna o dvou bodech zmizí. */
export function dropFlat(faces: readonly (readonly Vec3[])[]): Vec3[][] {
  const same = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.01;
  return faces
    .map((f) => f.filter((p, i) => !same(p, f[(i + f.length - 1) % f.length] as Vec3)))
    .filter((f) => f.length > 2);
}

/** Poslední hrana ramene (levý a pravý bod). */
export const lastEdge = (run: StairRun) => run.edges[run.edges.length - 1] as readonly [Vec2, Vec2];

/** Podesta, na které rameno končí. */
export const endLanding = (landings: readonly StairLanding[], run: StairRun) =>
  landingAtPoint(landings, mid(...lastEdge(run)), run.zEnd);

/**
 * Klín za poslední hranou ramene (podhled na ní ve výšce s0, sklon ramene) do spodního líce podesty `zl` – stejný
 * průřez jako u rovného ramene (`kneeSec`). null = není potřeba.
 */
export function planeKnee(run: StairRun, l: StairLanding, s0: number, zl: number): Vec3[][] | null {
  const [L, R] = lastEdge(run);
  const d = mul(norm(leftNormal(sub(L, R))), -1);
  const end = { ...run, start: mid(L, R), dir: d };
  const sec = kneeSec(end, l, 0, (u) => s0 + (u * run.rise) / (run.going || 1), zl);
  const side = (p: Vec2) => (sec ?? []).map(([u, z]) => p3(add(p, mul(d, u)), z));
  return sec && prism(side(L), side(R));
}

/** Středový úhel vodorovného zbytku zóny za posledním stupněm oblouku (rad), je-li podesta ten zbytek. */
export function arcRest(run: StairRun, l: StairLanding): number {
  const a = run.arc;
  if (!a) return 0;
  const rest = ((Math.abs(a.sweep) - run.treads * Math.abs(a.step)) * Math.PI) / 180;
  // Výseč má na vnějším poloměru víc bodů; navazující rovná podesta se ho dotýká jen v rohu.
  const onArc = l.outline.filter((p) => Math.abs(dist(p, a.center) - a.outer) < 0.5).length;
  return rest > 1e-3 && onArc > 1 ? rest : 0;
}
