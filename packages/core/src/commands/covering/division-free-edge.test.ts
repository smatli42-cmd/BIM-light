// Dělení ploch D2 – okrajové případy z kontroly rozdílu 2026-12-14: bod šikmé čáry mimo líc, vazba na
// neexistující otvor, sokl pod šikmou čárou, šikmá čára po rozdělení stěny.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../../covering/surfaces.ts';
import { dividerError } from '../../division/data.ts';
import { coveringDivision } from '../../queries/covering-division.ts';
import { modelIntegrity } from '../../queries/integrity.ts';
import { testBath } from '../../room-elevation/test-room.ts';
import { fixture } from '../../testing/fixture.ts';
import type { FaceRun } from '../../covering/faces.ts';
import { divisionPiece } from '../../covering/split-regions.ts';
import { freeDragPts } from '../../room-elevation/free-drag.ts';
import type { DividerAt, SurfaceDivision } from '../../division/types.ts';

interface Run {
  dividers: { id: string; dir: string; p?: { u: number; v: number }; q?: { u: number; v: number } }[];
}

function setup() {
  const f = fixture();
  const b = testBath(f);
  const room = () => f.model.rooms[b.roomId]!;
  const s = roomSurfaces(f.model, room()).find((x) => x.place === 'wall' && x.wallId === b.north)!;
  const face = { roomId: b.roomId, surface: `${s.wallId}:${s.side}` };
  const runs = () => (coveringDivision.run(f.model, face) as { runs: Run[] }).runs;
  const stored = () => Object.values(room().coverings?.divisions ?? {}).flatMap((d) => d.dividers);
  const ok = () => modelIntegrity.run(f.model, {}) as { ok: boolean };
  return { f, b, room, s, face, runs, stored, ok };
}

const UNIT_D = '(divider-free-edge)';

/** Rovný úsek líce po ose x od `x0` do `x1` (jako split-regions.test.ts). */
const run = (x0: number, x1: number) =>
  ({
    length: x1 - x0,
    uOf: (p: { x: number }) => p.x - x0,
    at: (u: number) => ({ point: { x: x0 + u, y: 0 }, dir: { x: 1, y: 0 } }),
  }) as unknown as FaceRun;

/** Dělení se šikmou čarou d1 z (a, va) do (b, vb) a díly pod / nad ní. */
const freeDiv = (a: DividerAt, va: number, b: DividerAt, vb: number): SurfaceDivision => ({
  dividers: [
    {
      id: 'd1',
      dir: 'free',
      at: a,
      pts: [
        { u: a, v: { from: 'floor', d: va } },
        { u: b, v: { from: 'floor', d: vb } },
      ],
      ends: ['edge', 'edge'],
    },
  ],
  parts: [
    { id: 'p1', typeId: null, cells: ['d1-'] },
    { id: 'p2', typeId: null, cells: ['d1+'] },
  ],
});

describe('kontrola rozdílu D2 2026-12-14: okraje šikmé čáry', () => {
  it(`navrh-deleni-ploch D2-1 ${UNIT_D}: bod za koncem líce = stejná přímka uložená uvnitř líce, model celistvý`, () => {
    const { f, face, runs, stored, ok } = setup();
    f.run('covering.divide', {
      ...face,
      zone: 2,
      dir: 'free',
      a: { u: -1000, v: 2200 },
      b: { u: 4000, v: 2700 },
    });
    expect(stored().map(dividerError)).toEqual([null]);
    expect(ok().ok).toBe(true);
    const d = runs()[0]!.dividers[0]!;
    // Přímka v = 2300 + u / 10: na u = 0 → 2300, na u = 3000 → 2600.
    expect(d.p!.v).toBeCloseTo(2300, 0);
    expect(d.q!.v).toBeCloseTo(2600, 0);
  });

  it(`navrh-deleni-ploch D2-5 ${UNIT_D}: posun bodů mimo líc (d < 0 od konce) příkaz odmítne`, () => {
    const { f, face } = setup();
    f.run('covering.divide', {
      ...face,
      zone: 2,
      dir: 'free',
      a: { u: 0, v: 2300 },
      b: { u: 3000, v: 2700 },
    });
    const pts = [
      { u: { from: 'start', d: -200 }, v: { from: 'floor', d: 2300 } },
      { u: { from: 'end', d: 0 }, v: { from: 'floor', d: 2700 } },
    ];
    expect(() => f.run('covering.moveDivider', { ...face, dividerId: 'd1', pts })).toThrow(/≥ 0/);
  });

  it(`navrh-deleni-ploch D2-6 ${UNIT_D}: vazba na otvor, který na líci není, příkaz odmítne`, () => {
    const { f, face } = setup();
    f.run('covering.divide', { ...face, zone: 1, dir: 'v', d: 1000, from: 'start' });
    expect(() =>
      f.run('covering.moveDivider', { ...face, dividerId: 'd1', from: 'opening:neni:left', d: 0 }),
    ).toThrow(/otvor/i);
  });

  it(`navrh-deleni-ploch D2-3 ${UNIT_D}: šikmá čára od spodku zóny nezmenší sokl (obvod zůstane)`, () => {
    const { f, b, room, face } = setup();
    const skirting = () =>
      roomSurfaces(f.model, room())
        .filter((x) => x.place === 'wall' && x.wallId === b.north)
        .reduce((a, x) => a + x.length, 0);
    const before = skirting();
    f.run('covering.divide', {
      ...face,
      at: { u: 1500, v: 1000 },
      dir: 'free',
      a: { u: 0, v: 0 },
      b: { u: 3000, v: 1500 },
    });
    expect(skirting()).toBeCloseTo(before, 0);
  });

  it(`navrh-deleni-ploch D2 / RC 7 ${UNIT_D}: po rozdělení stěny zůstane šikmá čára na místě (body na části)`, () => {
    const R = run(0, 3000);
    const div = freeDiv({ from: 'start', d: 0 }, 2300, { from: 'end', d: 0 }, 2600);
    const pts = (x: SurfaceDivision | null) => x?.dividers[0]?.pts;
    expect(pts(divisionPiece(div, 0, R, run(0, 1500), 0))).toEqual([
      { u: { from: 'start', d: 0 }, v: { from: 'floor', d: 2300 } },
      { u: { from: 'end', d: 0 }, v: { from: 'floor', d: 2450 } },
    ]);
    expect(pts(divisionPiece(div, 0, R, run(1500, 3000), 0))).toEqual([
      { u: { from: 'start', d: 0 }, v: { from: 'floor', d: 2450 } },
      { u: { from: 'end', d: 0 }, v: { from: 'floor', d: 2600 } },
    ]);
  });

  it(`navrh-deleni-ploch D2 / RC 7 ${UNIT_D}: čára celá pod podlahou části zmizí, díl nad ní zůstane`, () => {
    // Klesá z 300 na 0 v u = 1000: na části 1500…3000 je pod podlahou.
    const div = freeDiv({ from: 'start', d: 0 }, 300, { from: 'start', d: 1000 }, 0);
    expect(divisionPiece(div, 0, run(0, 3000), run(1500, 3000), 0)).toEqual({
      dividers: [],
      parts: [{ id: 'p2', typeId: null, cells: [''] }],
    });
  });
});

describe('kontrola rozdílu D2 2026-12-14: tah šikmé čáry za okraj líce', () => {
  const ext = { length: 3000, vb: 0, vt: 2700, bands: [] };
  const pts = [
    { u: { from: 'start', d: 0 }, v: { from: 'floor', d: 2300 } },
    { u: { from: 'end', d: 0 }, v: { from: 'floor', d: 2600 } },
  ] as const;
  it(`navrh-deleni-ploch D2-5 ${UNIT_D}: tah doprava = táž posunutá přímka s body na okraji, žádné d < 0`, () => {
    const out = freeDragPts(pts, ext, 500, 0)!;
    for (const p of out) {
      expect(p.u.d).toBeGreaterThanOrEqual(0);
      expect(p.v.d).toBeGreaterThanOrEqual(0);
    }
    // Posunutá přímka: v = 2300 + (u − 500) / 10 → na u = 0 je 2250.
    expect(out[0]).toEqual({ u: { from: 'start', d: 0 }, v: { from: 'floor', d: 2250 } });
  });
  it(`navrh-deleni-ploch D2-5 ${UNIT_D}: tah přímky úplně mimo líc nic nevrátí`, () => {
    expect(freeDragPts(pts, ext, 0, 5000)).toBeNull();
  });
});
