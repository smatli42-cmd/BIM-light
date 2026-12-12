// Vnitřní obložení střešního okna (pokyn uživatele 2026-12-12, Rozhodl Code 49): samostatný díl typu
// s materiálem a tloušťkou; skladba střechy pod ním neprosvítá ve 3D ani v řezu, ostění je uzavřené.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { ROOF_WINDOWS_SCENE } from '../samples/scenes-stresni-okna.ts';
import { findRoof } from '../roof/queries.ts';
import { roofSolidsCut, solidTriangles } from '../roof/solids.ts';
import { effectiveFrame } from '../section/frame.ts';
import { ringsOf } from '../section/pieces.ts';
import { sectionRoofWindows } from '../section/roof-windows.ts';
import type { Section } from '../section/types.ts';
import { dot3 } from '../roof/plane3.ts';
import { roofOpeningBody } from './body.ts';
import { roofPoint } from './frame.ts';
import { roofWindowLining, roofWindowLiningParts } from './lining.ts';
import { LINING_GAP } from './lining-default.ts';
import { roofWindowSolids } from './solids.ts';

const N = 'STAV-okna-dvere RC 49 / obložení';

function scene() {
  const m = buildSample(ROOF_WINDOWS_SCENE, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9) });
  const win = () => Object.values(ed.model.slabOpenings).find((o) => o.roofPlace?.width === 1190)!;
  return { ed, win };
}

type Tri = readonly [Vec3, Vec3, Vec3];
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

/** Vzdálenost průsečíku paprsku s trojúhelníkem (Möller–Trumbore), nebo null. */
function hit(o: Vec3, d: Vec3, [a, b, c]: Tri): number | null {
  const e1 = sub(b, a);
  const e2 = sub(c, a);
  const p = cross(d, e2);
  const det = dot3(e1, p);
  if (Math.abs(det) < 1e-9) return null;
  const tv = sub(o, a);
  const u = dot3(tv, p) / det;
  const q = cross(tv, e1);
  const v = dot3(d, q) / det;
  const t = dot3(e2, q) / det;
  return u < 0 || v < 0 || u + v > 1 || t <= 1e-6 ? null : t;
}

const trisOf = (mesh: readonly number[]): Tri[] => {
  const out: Tri[] = [];
  const p = (i: number) => ({ x: mesh[i] as number, y: mesh[i + 1] as number, z: mesh[i + 2] as number });
  for (let i = 0; i + 8 < mesh.length; i += 9) out.push([p(i), p(i + 3), p(i + 6)]);
  return out;
};

describe(N, () => {
  it(`${N}: výchozí sádrokarton 12,5 mm z knihovny, čtyři desky; materiál a tloušťka jdou změnit`, () => {
    const { ed, win } = scene();
    const l = roofWindowLining(ed.model, win());
    expect(ed.model.materials[l?.materialId ?? '']?.source?.itemId).toBe('plasterboard');
    expect(l?.boards).toHaveLength(4);
    const wood = Object.values(ed.model.materials).find((x) => x.source?.itemId === 'wood')!;
    const r = ed.execute('windowType.update', {
      typeId: win().fill?.typeId,
      roof: { lining: { materialId: wood.id, thickness: 18 } },
    });
    expect(r.ok).toBe(true);
    expect(roofWindowLining(ed.model, win())?.materialId).toBe(wood.id);
    const b = roofOpeningBody(ed.model, win())!;
    // Ostění (řez skladbou pod rámem) je o tloušťku desky a odstup 1 mm (plochy ne v jedné rovině, připomínka
    // uživatele 2026-12-12) za vnitřním lícem obložení.
    expect(LINING_GAP).toBe(1);
    b.reveal.forEach((k, i) => expect(k.c - (b.liningFaces[i]?.c ?? 0)).toBeCloseTo(18 + LINING_GAP, 6));
  });

  it(`${N}: ve 3D je z otvoru vidět jen obložení – paprsky ke všem čtyřem stranám ostění narazí nejdřív na desku`, () => {
    const { ed, win } = scene();
    const o = win();
    const b = roofOpeningBody(ed.model, o)!;
    const f = b.frame;
    const lining = roofWindowLiningParts(ed.model, o).flatMap((p) => trisOf(p.mesh));
    const roof = findRoof(ed.model, f.roof.id)!;
    const layers = roofSolidsCut(ed.model, roof).flatMap((s) => solidTriangles(s));
    const p = b.place;
    for (const w of [(f.offsets[0] ?? 0) + 5, 100, f.w0 - 5]) {
      const c = roofPoint(f, p.s, p.t + p.height / 2, w);
      const dirs = [f.u, { x: -f.u.x, y: -f.u.y, z: -f.u.z }, f.v, { x: -f.v.x, y: -f.v.y, z: -f.v.z }];
      for (const d of dirs) {
        const near = (ts: Tri[]) => Math.min(...ts.map((t) => hit(c, d, t) ?? Infinity));
        const toLining = near(lining);
        expect(toLining).toBeLessThan(Infinity);
        expect(toLining).toBeLessThan(near(layers));
      }
    }
  });

  it(`${N}: v řezu oknem obložení se šrafou materiálu, obě desky (nahoře a dole) tlusté 12,5 mm`, () => {
    const { ed, win } = scene();
    const s = Object.values(ed.model.sections).find((x) => x.name === 'Řez střešním oknem') as Section;
    const cut = sectionRoofWindows(ed.model, s, effectiveFrame(ed.model.sectionPresets, s)).cut;
    const lining = cut.filter((c) => c.elementId === win().id && c.g.hatch === 'material');
    const pieces = lining.flatMap((c) => c.pieces);
    expect(pieces.length).toBeGreaterThanOrEqual(1);
    const mat = ed.model.materials[pieces[0]?.materialId ?? ''];
    expect(mat?.source?.itemId).toBe('plasterboard');
    const rings = pieces.flatMap((x) => ringsOf(x.shapes));
    expect(rings.length).toBe(2);
  });

  it(`${N} (připomínka uživatele 2026-12-12 „prvky nejsou uzavřené“): každá deska obložení je uzavřené těleso s plochami ven`, () => {
    const { ed, win } = scene();
    const parts = roofWindowLiningParts(ed.model, win());
    expect(parts).toHaveLength(4);
    for (const p of parts) {
      const tris = trisOf(p.mesh);
      // Každá hrana patří právě dvěma plochám, jednou v každém směru (souhlasná orientace).
      const key = (a: Vec3, b: Vec3) => [a, b].map((q) => [q.x, q.y, q.z].map((v) => v.toFixed(3))).join('|');
      const count = new Map<string, number>();
      for (const [a, b, c] of tris)
        for (const [x, y] of [
          [a, b],
          [b, c],
          [c, a],
        ] as const)
          count.set(key(x, y), (count.get(key(x, y)) ?? 0) + 1);
      for (const [a, b, c] of tris)
        for (const [x, y] of [
          [a, b],
          [b, c],
          [c, a],
        ] as const) {
          expect(count.get(key(x, y))).toBe(1);
          expect(count.get(key(y, x))).toBe(1);
        }
      // Plochy ven = kladný objem (jinak 3D vnitřní líc desky nekreslí a skrz prosvítá střecha).
      const vol = tris.reduce((v, [a, b, c]) => v + dot3(a, cross(b, c)) / 6, 0);
      expect(vol).toBeGreaterThan(0);
    }
  });

  it(`${N} (připomínka uživatele 2026-12-12 – pruhy ve 3D): žádná plocha obložení ani lemování neleží na ploše skladby střechy`, () => {
    const { ed, win } = scene();
    const o = win();
    const f = roofOpeningBody(ed.model, o)!.frame;
    const roof = findRoof(ed.model, f.roof.id)!;
    const layers = roofSolidsCut(ed.model, roof).flatMap((s) => solidTriangles(s));
    const mine = roofWindowSolids(ed.model, o).filter((p) => p.role === 'lining' || p.role === 'sill');
    const onLayer = (q: Vec3) =>
      layers.some(([a, b, c]) => {
        const n = cross(sub(b, a), sub(c, a));
        const len = Math.hypot(n.x, n.y, n.z);
        if (len < 1e-6 || Math.abs(dot3(n, sub(q, a))) / len > 0.2) return false;
        const inside = (x: Vec3, y: Vec3) => dot3(cross(sub(y, x), sub(q, x)), n) >= -1e-6;
        return inside(a, b) && inside(b, c) && inside(c, a);
      });
    const hits = mine.flatMap((p) =>
      trisOf(p.mesh)
        .map(([a, b, c]) => ({
          role: p.role,
          q: { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z: (a.z + b.z + c.z) / 3 },
        }))
        .filter((x) => onLayer(x.q)),
    );
    expect(hits).toEqual([]);
  });
});
