// Komu čára patří: na styku dvou prvků mají tutéž hranu oba. Dostane ji ten, jehož plocha je vedle čáry blíž kameře;
// prvek schovaný za druhým ji nedostane nikdy. Hranu, kterou má jen jeden (skříň na podlaze), drží on.
import { maxOf } from '../geometry/long-list.ts';
import type { Candidate } from './candidates.ts';
import type { Soup } from './soup.ts';
import { depthAt } from './spans.ts';
import type { LineScene } from './types.ts';
import type { LineField } from './visible-lines.ts';

/** Jak daleko od čáry se porovná hloubka obou ploch (mm papíru). */
const BESIDE = 1;

export const ownerOf = (scene: LineScene, body: number): string => scene.bodies[body]?.owner ?? '';

export interface Claim {
  readonly body: number;
  /** Nárok na čáru, kterou má i jiný prvek: 2 = blíž kameře, 1 = dál, 0 = jeho plocha u čáry není vidět. */
  readonly lead: number;
}

/** Bod na úsečce a jednotková kolmice doleva. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly nx: number;
  readonly ny: number;
}

const middles = new WeakMap<Soup, Float64Array>();

/** Průměrná hloubka viditelných ploch každého tělesa. */
function middlesOf(s: Soup): Float64Array {
  const old = middles.get(s);
  if (old) return old;
  const sum = new Float64Array(s.count ? maxOf(s.body.subarray(0, s.count)) + 1 : 0);
  const n = new Float64Array(sum.length);
  for (let t = 0; t < s.count; t++) {
    const mid = (k: number) =>
      ((s.xy[6 * t + k] as number) + (s.xy[6 * t + k + 2] as number) + (s.xy[6 * t + k + 4] as number)) / 3;
    const b = s.body[t] as number;
    sum[b] = (sum[b] as number) + depthAt(s, t, mid(0), mid(1));
    n[b] = (n[b] as number) + 1;
  }
  const out = sum.map((x, i) => x / (n[i] || 1));
  middles.set(s, out);
  return out;
}

/** Je těleso plochy `l` blíž než těleso plochy `r`? Při úplné shodě dřívější v pořadí. */
function firstOf(s: Soup, l: number, r: number): boolean {
  const [a, b] = [s.body[l] as number, s.body[r] as number];
  const m = middlesOf(s);
  const [da, db] = [m[a] as number, m[b] as number];
  return da === db ? a < b : da < db;
}

/** Nárok tělesa; `l`, `r` = plochy, které se čáry vlevo a vpravo dotýkají (−1 = žádná). */
function leadOf(f: LineField, body: number, at: Spot, l: number, r: number): number {
  const own = ownerOf(f.scene, body);
  const mine = (t: number) => t >= 0 && ownerOf(f.scene, f.soup.body[t] as number) === own;
  const [a, b] = [mine(l), mine(r)];
  if (!a && !b) return 0;
  if ((a && b) || l < 0 || r < 0) return 2;
  const k = BESIDE * f.scene.unit;
  const left = depthAt(f.soup, l, at.x + at.nx * k, at.y + at.ny * k);
  const right = depthAt(f.soup, r, at.x - at.nx * k, at.y - at.ny * k);
  // Stejně daleko (jedna rovina, souměrná izometrie): blíž je prvek, který je blíž jako celek.
  if (Math.abs(left - right) < f.slack(left) * 0.1) return firstOf(f.soup, l, r) === a ? 2 : 1;
  return left < right === a ? 2 : 1;
}

/** Nárok úsečky na čáru; průnik dvou těles patří tomu s větším nárokem. */
export function claimOf(f: LineField, c: Candidate, at: Spot, l: number, r: number): Claim {
  const first = { body: c.body, lead: leadOf(f, c.body, at, l, r) };
  if (c.other === undefined || first.lead === 2) return first;
  const second = { body: c.other, lead: leadOf(f, c.other, at, l, r) };
  return second.lead > first.lead ? second : first;
}
