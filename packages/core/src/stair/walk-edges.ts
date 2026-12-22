// Výstupní čára zóny se zabíhavými stupni ze dvou obecných okrajů (etapa K1c; navrh-schodiste-2 část 2.4 bod 3,
// ČSN 73 4130): okraje můžou mít různý počet lomů (zkosený roh, U bez zrcadla, libovolný úhel). Čára je okraj
// posunutý o normovou vzdálenost (od vnějšího okraje 300 / 400 / třetina / osa, `walklineFromOuter`), nebo
// podle `division.walkline`; každý roh posunutého okraje se zaoblí obloukem se středem na ose úhlu tam, kde
// osa potká okraj na vnitřní straně lomu (u stálé šířky = vnitřní roh ramene, jako dosud). Dělicí body
// stupňů jsou od sebe o tětivu b (doplněk E8: b v oblouku se měří po tětivě).
import { add, angleOf, cross, dist, dot, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { offsetPolyline } from '../railing/offset.ts';
import type { StairWalkline } from './footprint.ts';
import { lineHits, nearestHit } from './polyline.ts';
import { walkAt, walklineFromOuter, type Walk, type WalkPart, type WalkTurn } from './walk.ts';

const turnAngle = (a: Vec2, b: Vec2) => Math.atan2(cross(a, b), dot(a, b));

/** Body bez opakování (< 0,5 mm). */
export const dedupe = (p: readonly Vec2[]): Vec2[] =>
  p.filter((q, i) => i === 0 || dist(q, p[i - 1] as Vec2) > 0.5);

/** Strany lomů okraje (1 = doleva, −1 = doprava); obrat o 180° se nepočítá (strana není jasná). */
function turnSides(p: readonly Vec2[]): number[] {
  const q = dedupe(p);
  const dirs = q.slice(1).map((x, i) => norm(sub(x, q[i] as Vec2)));
  return dirs.slice(1).flatMap((d, i) => {
    const a = turnAngle(dirs[i] as Vec2, d);
    return Math.abs(a) > 1e-6 && Math.abs(a) < Math.PI - 1e-3 ? [Math.sign(a)] : [];
  });
}

/** Okraj, od kterého se čára posouvá, a o kolik (kladně = k druhému okraji). */
function reference(sides: number[], width: number, w: StairWalkline): { ref: 'left' | 'right'; d: number } {
  const same = sides.length > 0 && sides.every((s) => s === sides[0]);
  if (w === 'norm')
    return same
      ? { ref: sides[0] === 1 ? 'right' : 'left', d: walklineFromOuter(width) }
      : { ref: 'left', d: width / 2 };
  if (w.from === 'axis') return { ref: 'left', d: width / 2 - w.offset };
  return { ref: w.from, d: w.offset };
}

/** Průsečík přímky p + d·t s přímkou přes a, b (nebo p, když jsou rovnoběžné). */
function meetLine(p: Vec2, d: Vec2, a: Vec2, b: Vec2): Vec2 {
  const e = sub(b, a);
  const den = cross(d, e);
  return Math.abs(den) < 1e-9 ? p : add(p, mul(d, cross(sub(a, p), e) / den));
}

interface Fillet {
  readonly j: number;
  readonly th: number;
  readonly v: Vec2;
  tan: number;
}

/** Oblouky v rozích posunutého okraje (délka tečny zkrácená, aby se oblouky do úseků vešly). */
function fillets(raw: readonly Vec2[], left: readonly Vec2[], right: readonly Vec2[]): Fillet[] {
  const dirs = raw.slice(1).map((p, i) => norm(sub(p, raw[i] as Vec2)));
  const out: Fillet[] = [];
  for (let j = 1; j < raw.length - 1; j++) {
    const [d1, d2] = [dirs[j - 1] as Vec2, dirs[j] as Vec2];
    const th = turnAngle(d1, d2);
    if (Math.abs(th) < 1e-6) continue;
    const side = th > 0 ? 1 : -1;
    const v = mul(norm(add(leftNormal(d1), leftNormal(d2))), side);
    const P = raw[j] as Vec2;
    const inner = side === 1 ? left : right;
    const hit = nearestHit(lineHits(inner, P, v), 0, 1e-6);
    const D = hit ? hit.t : Math.min(...inner.map((q) => dist(q, P)));
    out.push({ j, th, v, tan: D * Math.sin(Math.abs(th) / 2) });
  }
  // Tečny dvou oblouků na jednom úseku se nesmí překrýt (krajní úseky mají celou délku).
  for (let i = 0; i < out.length; i++) {
    const f = out[i] as Fillet;
    const before = dist(raw[f.j] as Vec2, raw[f.j - 1] as Vec2);
    const after = dist(raw[f.j] as Vec2, raw[f.j + 1] as Vec2);
    const prev = out[i - 1]?.j === f.j - 1 ? 0.5 : 1;
    const next = out[i + 1]?.j === f.j + 1 ? 0.5 : 1;
    f.tan = Math.min(f.tan, before * prev, after * next);
  }
  return out;
}

/** Výstupní čára zóny z levého a pravého okraje, nebo text chyby. */
export function walkFromEdges(
  left: readonly Vec2[],
  right: readonly Vec2[],
  walkline: StairWalkline = 'norm',
): Walk | string {
  const [L, R] = [dedupe(left), dedupe(right)];
  if (L.length < 2 || R.length < 2) return 'Okraj ramene potřebuje aspoň 2 různé body';
  const width = dist(L[0] as Vec2, R[0] as Vec2);
  const { ref, d } = reference([...turnSides(L), ...turnSides(R)], width, walkline);
  const dd = Math.max(0, Math.min(width, d));
  const base = ref === 'left' ? L : R;
  const raw = dedupe(offsetPolyline(base, ref === 'left' ? -dd : dd));
  if (raw.length < 2) return 'Výstupní čára zóny nejde spočítat';
  // Začátek a konec na první a poslední hraně zóny (hrana nemusí být kolmá k okraji).
  const n = raw.length;
  raw[0] = meetLine(raw[0] as Vec2, norm(sub(raw[1] as Vec2, raw[0] as Vec2)), L[0] as Vec2, R[0] as Vec2);
  raw[n - 1] = meetLine(
    raw[n - 1] as Vec2,
    norm(sub(raw[n - 1] as Vec2, raw[n - 2] as Vec2)),
    L[L.length - 1] as Vec2,
    R[R.length - 1] as Vec2,
  );
  const parts: WalkPart[] = [];
  const turns: WalkTurn[] = [];
  let cur = raw[0] as Vec2;
  let length = 0;
  const line = (b: Vec2) => {
    const len = dist(cur, b);
    if (len > 1e-6) parts.push({ kind: 'line', a: cur, b, len });
    length += len;
    cur = b;
  };
  for (const f of fillets(raw, L, R)) {
    const P = raw[f.j] as Vec2;
    const d1 = norm(sub(P, raw[f.j - 1] as Vec2));
    const d2 = norm(sub(raw[f.j + 1] as Vec2, P));
    const a = Math.abs(f.th);
    const r = f.tan / Math.tan(a / 2);
    const c = add(P, mul(f.v, r / Math.cos(a / 2)));
    const t1 = sub(P, mul(d1, f.tan));
    line(t1);
    turns.push({ vertex: f.j, side: f.th > 0 ? 1 : -1, from: length, to: length + r * a });
    if (r * a > 1e-6) parts.push({ kind: 'arc', c, r, a0: angleOf(sub(t1, c)), sweep: f.th, len: r * a });
    length += r * a;
    cur = add(P, mul(d2, f.tan));
  }
  line(raw[n - 1] as Vec2);
  const d0 = norm(sub(L[1] as Vec2, L[0] as Vec2));
  const mid0 = mul(add(L[0] as Vec2, R[0] as Vec2), 0.5);
  return { parts, length, turns, offset: cross(d0, sub(raw[0] as Vec2, mid0)) };
}

/** Délka po čáře o tětivu b dál od délky s0 (b v oblouku po tětivě, E8). */
export function chordStep(w: Walk, s0: number, b: number): number {
  const p0 = walkAt(w, s0).p;
  let ds = b;
  for (let i = 0; i < 12; i++) {
    const c = dist(walkAt(w, s0 + ds).p, p0);
    if (Math.abs(c - b) < 1e-7) break;
    ds += b - c;
  }
  return s0 + ds;
}

/** Délky po výstupní čáře dělicích bodů 0…n: od začátku čáry, sousední body o tětivu b od sebe. */
export function chordStations(w: Walk, n: number, b: number): number[] {
  const st = [0];
  for (let k = 1; k <= n; k++) st.push(chordStep(w, st[k - 1] as number, b));
  return st;
}

/** b (tětiva) tak, aby n stupňů vyplnilo výstupní čáru přesně (rozhodnutí going `fit`). */
export function fitChord(w: Walk, n: number): number {
  if (n <= 0 || w.length <= 0) return 0;
  let b = w.length / n;
  for (let i = 0; i < 20; i++) {
    const s = chordStations(w, n, b)[n] as number;
    if (Math.abs(s - w.length) < 1e-6) break;
    b *= w.length / s;
  }
  return b;
}
