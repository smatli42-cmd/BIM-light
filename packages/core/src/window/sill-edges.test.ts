import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { sectionFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { fillPlace } from './place.ts';
import { fillElevation } from './section-proj.ts';
import { fillSolids, OUTER_SILL } from './solids.ts';

function setup(template = 'okno-1k') {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(5000, 0));
  const [o] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref' });
  const op = () => f.model.openings[o as string]!;
  return { f, op };
}

const zs = (mesh: number[]) => mesh.filter((_, i) => i % 3 === 2);

describe('připomínka uživatele 2026-11-30 (okna 5): parapet leží na spodním ostění, ne ve zdi', () => {
  it('3D: vnitřní i vnější parapet má spodek ve dně otvoru (horní líc zdiva) a vršek nad ním', () => {
    const { f, op } = setup();
    const p = fillPlace(f.model, op())!;
    const sills = fillSolids(f.model, op()).filter((x) => x.role === 'sill');
    expect(sills).toHaveLength(2);
    const tops = sills.map((s) => Math.max(...zs(s.mesh)) - p.bottom).sort((a, b) => a - b);
    for (const s of sills) expect(Math.min(...zs(s.mesh))).toBeCloseTo(p.bottom, 6);
    expect(tops).toEqual([OUTER_SILL, p.type.sills.inner.thickness].sort((a, b) => a - b));
  });

  it('pohled: parapet na straně pohledu stojí na dně otvoru stejně jako ve 3D', () => {
    const { f, op } = setup();
    const p = fillPlace(f.model, op())!;
    let seen = 0;
    for (const y of [-3000, 3000])
      for (const direction of ['left', 'right'] as const) {
        const fr = sectionFrame({ points: [vec(-1000, y), vec(6000, y)], direction, depth: null });
        const e = fillElevation(f.model, op(), fr);
        if (!e) continue;
        seen++;
        const sill = e.shapes.find((s) => {
          const ys = s.outer.map((q: Vec2) => q.y);
          return Math.abs(Math.min(...ys) - p.bottom) < 1e-6 && Math.max(...ys) - p.bottom <= 30;
        });
        expect(sill).toBeDefined();
      }
    expect(seen).toBe(2);
  });
});

/** Hrany jako dvojice bodů. */
function segs(e: number[]): [number[], number[]][] {
  const out: [number[], number[]][] = [];
  for (let i = 0; i + 5 < e.length; i += 6) out.push([e.slice(i, i + 3), e.slice(i + 3, i + 6)]);
  return out;
}

/** Každá hrana sítě sdílená právě dvěma trojúhelníky = uzavřené těleso bez vnitřních stěn. */
function watertight(mesh: number[]): boolean {
  const key = (i: number) =>
    mesh
      .slice(i, i + 3)
      .map((v) => v.toFixed(3))
      .join(',');
  const count = new Map<string, number>();
  for (let t = 0; t + 8 < mesh.length; t += 9) {
    const k = [key(t), key(t + 3), key(t + 6)];
    for (let i = 0; i < 3; i++) {
      const e = [k[i], k[(i + 1) % 3]].sort().join('|');
      count.set(e, (count.get(e) ?? 0) + 1);
    }
  }
  return [...count.values()].every((c) => c === 2);
}

describe('připomínka uživatele 2026-11-30 (okna 6): oblouk ve 3D bez čar mezi dílky', () => {
  it('obloukový rám: jedno uzavřené těleso, podélné hrany jen v rozích (ne na každém zlomu oblouku)', () => {
    const { f, op } = setup('okno-oblouk');
    // Šířka rámu jiná než hloubka, ať se hrany přes čelo nepletou s podélnými (rám okna je 50 × 50).
    f.run('windowType.update', { typeId: op().fill!.typeId, frame: { width: 70 } });
    const frame = fillSolids(f.model, op()).find((x) => x.role === 'frame')!;
    expect(watertight(frame.mesh)).toBe(true);
    const p = fillPlace(f.model, op())!;
    const depth = p.type.frame.depth;
    const along = segs(frame.edges).filter(
      ([a, b]) =>
        Math.abs(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) - depth) < 1e-6 && Math.abs(a[2]! - b[2]!) < 1e-6,
    );
    // Dva spodní rohy vně + dva uvnitř (+ případně náběhy oblouku) – ne desítky dílků.
    expect(along.length).toBeGreaterThanOrEqual(4);
    expect(along.length).toBeLessThanOrEqual(8);
    // Žádná čára přes čelo rámu z vnějšího obrysu na vnitřní (dřív „cihly“ po oblouku).
    const fw = p.type.frame.width;
    const across = segs(frame.edges).filter(([a, b]) => {
      const len = Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
      return Math.abs(len - fw) < 1;
    });
    expect(across).toHaveLength(0);
  });

  it('obdélníkové okno: rám má podélné hrany ve všech 8 rozích', () => {
    const { f, op } = setup();
    const frame = fillSolids(f.model, op()).find((x) => x.role === 'frame')!;
    expect(watertight(frame.mesh)).toBe(true);
    const depth = fillPlace(f.model, op())!.type.frame.depth;
    const along = segs(frame.edges).filter(
      ([a, b]) => Math.abs(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) - depth) < 1e-6,
    );
    expect(along).toHaveLength(8);
  });
});
