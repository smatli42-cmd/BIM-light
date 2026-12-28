// Paměť množinových operací podle souřadnic (fronta VJ-1, V3-1): po posunu jedné stěny se ořezy ostatních stěn,
// místností a střech počítají znovu ze stejných čísel. Výsledek závisí jen na vstupu operace, ne na modelu, proto
// nemůže zastarat – jiné číslo znamená jiný klíč. Klíč se porovnává celý, otisk jen vybírá přihrádku.
import type { MultiPolygon } from 'polygon-clipping';
import { countWork } from '../memo/work-counts.ts';
import { robust, type ClipOp } from './robust-clip.ts';

interface Entry {
  readonly input: Float64Array;
  readonly result: MultiPolygon;
}

/** Kolik čísel vstupů a výsledků drží jedna polovina paměti (8 B na číslo vstupu); drží se nejvýš dvě poloviny. */
const LIMIT = 1_000_000;

let young = new Map<number, Entry>();
let old = new Map<number, Entry>();
let held = 0;

let numbers = new Float64Array(4096);
let bits = new Uint32Array(numbers.buffer);
let used = 0;

function put(v: number) {
  if (used === numbers.length) {
    const next = new Float64Array(used * 2);
    next.set(numbers);
    numbers = next;
    bits = new Uint32Array(numbers.buffer);
  }
  numbers[used++] = v;
}

const opIds = new WeakMap<ClipOp, number>();
let nextOp = 1;

/** Číslo operace v klíči: průnik a sjednocení týchž tvarů jsou dva záznamy. */
function opId(op: ClipOp): number {
  const id = opIds.get(op) ?? nextOp++;
  opIds.set(op, id);
  return id;
}

/** Operace a vstup jako řada čísel: počty mnohoúhelníků, obrysů a bodů oddělují souřadnice. */
function flatten(op: ClipOp, geoms: readonly MultiPolygon[]) {
  used = 0;
  put(opId(op));
  for (const g of geoms) {
    put(g.length);
    for (const poly of g) {
      put(poly.length);
      for (const ring of poly) {
        put(ring.length);
        for (const p of ring) {
          put(p[0]);
          put(p[1]);
        }
      }
    }
  }
}

/** Otisk řady čísel (53 bitů). */
function hash(): number {
  let [a, b] = [0x811c9dc5, 0x9e3779b9];
  for (let i = 0; i < used * 2; i++) {
    const w = bits[i] as number;
    a = Math.imul(a ^ w, 0x01000193);
    a ^= a >>> 15;
    b = Math.imul(b ^ w, 0x85ebca6b);
    b ^= b >>> 13;
  }
  return (a >>> 0) * 0x200000 + ((b >>> 0) & 0x1fffff);
}

function same(e: Entry | undefined): e is Entry {
  if (!e || e.input.length !== used) return false;
  // Nečíslo se nerovná ani samo sobě: takový vstup se vždy počítá (a chyba knihovny se vyhodí) znovu.
  for (let i = 0; i < used; i++) if (e.input[i] !== numbers[i]) return false;
  return true;
}

const size = (m: MultiPolygon) => m.reduce((s, p) => s + p.reduce((n, r) => n + 2 * r.length, 0), 0);

/** Uloží výsledek; plná mladší polovina se stane starší a dosavadní starší vypadne (nejdéle nepoužité). */
function keep(key: number, e: Entry) {
  young.set(key, e);
  held += e.input.length + size(e.result);
  if (held < LIMIT) return;
  old = young;
  young = new Map();
  held = 0;
}

/** Operace `op` s pamětí. Výsledek je sdílený – příjemce ho nesmí měnit (polygon.ts z něj skládá nové objekty). */
export function clipped(op: ClipOp, a: MultiPolygon, ...b: MultiPolygon[]): MultiPolygon {
  flatten(op, [a, ...b]);
  const key = hash();
  const hit = young.get(key);
  if (same(hit)) return hit.result;
  const before = old.get(key);
  if (same(before)) {
    keep(key, before);
    return before.result;
  }
  const input = numbers.slice(0, used);
  countWork('polygonClip');
  const result = robust(op, a, ...b);
  keep(key, { input, result });
  return result;
}

/** Zapomene všechno (testy: srovnání s výpočtem bez paměti). */
export function clearClipMemo() {
  young = new Map();
  old = new Map();
  held = 0;
}
