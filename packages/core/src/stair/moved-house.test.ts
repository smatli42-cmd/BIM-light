// Poloha domu na schodišti nic nemění (revize 12-29): všechna schodiště ukázek posunutá, otočená a zrcadlená i s domem
// mají tytéž stupně, podesty, díly, podchodnou výšku, zábradlí a nálezy. Chybu ve znaménku u počátku testy neuvidí.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRailings, railingGeometry } from '../railing/geometry.ts';
import { railingSolids } from '../railing/solids.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems } from '../rules/items.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { stairHeadroom } from './headroom.ts';
import { stairSolids, stairTriangles } from './solids.ts';

type P = { readonly x: number; readonly y: number; readonly z?: number };
interface Way {
  readonly name: string;
  readonly command: string;
  readonly params: Record<string, unknown>;
  /** Bod po změně zpátky na místo před ní. */
  back(p: P): Vec2;
}
const turn = (deg: number): Way => {
  const c = { x: 1234, y: -567 };
  const [cos, sin] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return {
    name: `otočení o ${deg}°`,
    command: 'selection.transform',
    params: { rotate: { center: c, angleDeg: deg } },
    back: ({ x, y }) => ({
      x: c.x + (x - c.x) * cos + (y - c.y) * sin,
      y: c.y - (x - c.x) * sin + (y - c.y) * cos,
    }),
  };
};
const WAYS: readonly Way[] = [
  {
    name: 'posun',
    command: 'selection.move',
    params: { vector: { x: 23450, y: -78900 } },
    back: ({ x, y }) => ({ x: x - 23450, y: y + 78900 }),
  },
  turn(90),
  turn(180),
  turn(33),
  {
    name: 'zrcadlení',
    command: 'selection.transform',
    params: { mirror: { a: { x: -5000, y: 0 }, b: { x: -5000, y: 1000 } } },
    back: ({ x, y }) => ({ x: -10000 - x, y }),
  },
];

/** Všechno z modelu ve tvaru výběru. */
function everything(m: Model): Record<string, string[]> {
  const sel: Record<string, string[]> = {};
  for (const it of allItems(m)) {
    const key = CROSS_RULES[it.kind]?.selectionKey;
    if (key) (sel[key] ??= []).push(it.id);
  }
  return sel;
}

type Facts = Record<string, unknown>;

/** Body zpátky na původním místě; na pořadí nezáleží (zrcadlení obrátí směr obrysu). */
const spots = (ps: readonly P[], back: Way['back']) => ps.map((p) => ({ ...back(p), z: p.z ?? 0 }));

/** Objem tělesa (m³ × 1000) od jeho vlastního vrcholu, ať daleko od počátku neubývá přesnost. */
function volume(tris: readonly (readonly [P, P, P])[]): number {
  const o = tris[0]?.[0] ?? { x: 0, y: 0 };
  const at = (p: P) => [p.x - o.x, p.y - o.y, (p.z ?? 0) - (o.z ?? 0)] as const;
  const six = tris.reduce((v, t) => {
    const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = [at(t[0]), at(t[1]), at(t[2])];
    return v + ax * (by * cz - cy * bz) - ay * (bx * cz - cx * bz) + az * (bx * cy - cx * by);
  }, 0);
  return Math.abs(six) / 6e6;
}

function facts(m: Model, back: Way['back']): Facts {
  const out: Facts = {};
  for (const s of allStairs(m)) {
    const g = stairGeometry(m, s);
    if (typeof g === 'string') {
      out[`${s.id}`] = g;
      continue;
    }
    for (const x of g.skeleton.steps)
      out[`${s.id} stupeň ${x.number}`] = [
        x.rise,
        x.z,
        x.going,
        spots(x.front, back),
        spots(x.outline ?? [], back),
      ];
    g.layout.landings.forEach((l, i) => (out[`${s.id} podesta ${i}`] = [l.z, spots(l.outline, back)]));
    for (const run of g.layout.runs)
      out[`${s.id} rameno ${run.index}`] = [
        run.treads,
        run.width,
        run.going,
        run.zStart,
        run.zEnd,
        run.narrowest,
      ];
    const head = stairHeadroom(m, g.layout, s.status);
    out[`${s.id} podchodná výška`] = [head.min, head.at];
    out[`${s.id} poznámky`] = g.skeleton.notes.map((n) => n.text);
    const parts: Record<string, number> = {};
    for (const b of stairSolids(g)) {
      // Levá schodnice je po zrcadlení pravá: obě pod jedním klíčem.
      const key = b.key.replace(/stringer:\d+/, 'stringer');
      parts[key] = (parts[key] ?? 0) + volume(stairTriangles(b));
    }
    out[`${s.id} díly`] = Object.entries(parts).sort(([a], [b]) => (a < b ? -1 : 1));
  }
  for (const x of allRailings(m)) {
    const g = railingGeometry(m, x);
    if (typeof g === 'string') out[x.id] = g;
    else
      out[`${x.id} zábradlí`] = [
        [g.lengths.plan, g.lengths.real, g.height, g.requiredHeight, g.parts.posts.length],
        spots(g.path, back),
        g.parts.bars.map((b) => b.kind).sort(),
        spots(
          g.parts.bars.filter((b) => b.kind === 'post').map((b) => b.a),
          back,
        ),
        g.parts.panels.length,
        railingSolids(g.parts).length,
      ];
  }
  return out;
}

const isPoint = (x: unknown): x is Required<P> => typeof x === 'object' && !!x && 'x' in x;
const near = (a: Required<P>, b: Required<P>) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.5;
function same(x: unknown, y: unknown): boolean {
  if (typeof x === 'number' && typeof y === 'number') return Math.abs(x - y) <= 0.5;
  if (!Array.isArray(x) || !Array.isArray(y)) return x === y;
  if (x.length !== y.length) return false;
  if (x.every(isPoint) && y.every(isPoint)) return x.every((p) => y.some((q) => near(p, q)));
  return x.every((v, i) => same(v, y[i]));
}
/** Klíče, ve kterých se výsledky liší o víc než půl milimetru (u dílu o půl litru). */
const differs = (a: Facts, b: Facts): string[] =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !same(a[k], b[k]));

const KEYS = SAMPLES.map((s) => s.key).filter((k) => k.startsWith('schodiste'));

describe('základ 4: schodiště nezávisí na poloze domu', () => {
  it('ukázky schodišť', () => expect(KEYS.length).toBeGreaterThan(30));

  it.each(KEYS)('základ 4: %s – posun, otočení a zrcadlení nechá stupně, díly i zábradlí', (key) => {
    const m = buildSample(
      SAMPLES.find((s) => s.key === key)!,
      sequentialIds(),
    );
    const home = facts(m, (p) => ({ x: p.x, y: p.y }));
    const bad = WAYS.flatMap((w) => {
      const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
      const res = e.execute(w.command, { ...everything(m), ...w.params });
      if (!res.ok) return [`${w.name}: ${res.error.message}`];
      return differs(home, facts(e.model, w.back)).map((k) => `${w.name}: ${k}`);
    });
    expect(bad).toEqual([]);
  });
});
