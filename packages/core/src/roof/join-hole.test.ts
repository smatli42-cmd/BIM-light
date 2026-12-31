// Odpojený pultový vikýř a otvor v hlavní střeše posunutý výš (nálezy ze skutečného projektu 30. 12. 2026): střecha
// vikýře v otvoru pokračuje celou skladbou až k jeho hraně, nezůstane prázdný klín.
import { describe, expect, it } from 'vitest';
import { difference, polygonsArea, rect, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { fixture } from '../testing/fixture.ts';
import { roofUnderside } from '../wall-roof/underside.ts';
import { roofCut } from './section.ts';
import { roofSolidsCut } from './solids.ts';
import type { Roof } from './types.ts';

/** Sedlová střecha 30° s vikýřem 5°, odpojeným; `shift` = o kolik se horní hrana otvoru posune k hřebeni (mm). */
function scene(shift: number, ceiling: number | null = null) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 30, refOffset: 800 },
    rect: { a: { x: 0, y: 0 }, b: { x: 14000, y: 12000 } },
  });
  const [id = ''] = f.run('dormer.create', {
    ...{ roofId, edge: 0, along: 5000, eaveDistance: 600, roofTo: 'slope', slope: 5, window: false },
  });
  const roofs = () => Object.values(f.model.elements).filter((e): e is Roof => e.category === 'roof');
  const dormerId = roofs().find((r) => r.id !== roofId)!.id;
  f.run('dormer.detach', { dormerIds: [id] });
  const hole = Object.values(f.model.slabOpenings)[0] as SlabOpening;
  const top = Math.max(...hole.outline.map((p) => p.y));
  const outline = hole.outline.map((p) => (p.y > top - 1 ? { x: p.x, y: p.y + shift } : p));
  if (shift) f.run('slabOpening.setOutline', { openingId: hole.id, outline });
  if (ceiling !== null) {
    const y = ceiling;
    const [slabId = ''] = f.run('slab.create', {
      ...{
        storeyId: f.storeyId,
        typeId: 'slab-type-ceiling-attic',
        slabFunction: 'ceiling',
        topOffset: 2500,
      },
      rect: { a: { x: 3000, y }, b: { x: 7000, y: 6000 } },
    });
    f.run('slab.joinRoof', { slabId, roofId, planes: [0] });
  }
  const [sectionId = ''] = f.run('section.create', {
    start: { x: 5000, y: -2000 },
    end: { x: 5000, y: 13000 },
  });
  const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[sectionId]!);
  const cut = (rid: string) =>
    roofCut(f.model, f.model.elements[rid] as Roof, frame, null).reduce<PlanePolygon[]>(
      (a, p) => unionAll(a, [...p.shapes]),
      [],
    );
  return { f, main: cut(roofId), dormer: cut(dormerId), edge: top + 2000, dormerId };
}
const inBand = (ps: PlanePolygon[], u0: number, u1: number) =>
  polygonsArea(ps) - polygonsArea(difference(ps, [rect(u0, -1e5, u1, 1e5)]));

describe('nálezy z praxe 30. 12. 2026 / odpojený vikýř: styk s hlavní střechou bez prázdného klínu', () => {
  it('v posunutém otvoru je pod krytinou plná skladba vikýře', () => {
    const { main, dormer, edge } = scene(300);
    const all = unionAll(main, dormer);
    // Na každé svislici v otvoru je materiál od spodního líce vikýře po krytinu bez mezery.
    for (const u of [edge + 20, edge + 150, edge + 280]) {
      const column = all.flatMap((p) => polygonSpans(p, u)).sort((a, b) => a[0] - b[0]);
      const gap = column.reduce((g, s, i) => g + Math.max(0, i ? s[0] - (column[i - 1]?.[1] ?? 0) : 0), 0);
      expect(gap).toBeLessThan(0.5);
      expect(inBand(dormer, u - 1, u + 1) / 2).toBeGreaterThan(200);
    }
  });

  it('střechy se nepřekrývají a otvor na svém místě nic nemění', () => {
    for (const shift of [0, 300]) {
      const { main, dormer } = scene(shift);
      const both = polygonsArea(main) + polygonsArea(dormer) - polygonsArea(unionAll(main, dormer));
      expect(both).toBeLessThan(500);
    }
  });
});

describe('zkouška podkroví 31. 12. / 3: zkrácený otvor pod odpojeným vikýřem', () => {
  it('vikýř leží na hlavní střeše, krytina pod ním končí na jeho spodním líci', () => {
    const { main, dormer, edge } = scene(-400);
    const both = polygonsArea(main) + polygonsArea(dormer) - polygonsArea(unionAll(main, dormer));
    expect(both).toBeLessThan(500);
    for (const u of [edge - 380, edge - 200, edge - 20]) {
      const at = (ps: PlanePolygon[]) => ps.flatMap((p) => polygonSpans(p, u));
      const [low, high] = [at(main), at(dormer)];
      expect([low.length, high.length]).toEqual([1, 1]);
      const gap = (high[0]?.[0] ?? 0) - (low[0]?.[1] ?? 0);
      expect(gap).toBeGreaterThan(-0.5);
      // Mezera jen dokud je spodek vikýře nad krytinou hlavní střechy.
      if (u > edge - 300) expect(gap).toBeLessThan(0.5);
    }
  });

  it('úzký otvor (komín) pod vikýřem se za jeho otvor nebere: vikýř nepřijde o spodní vrstvy', () => {
    const inner = (narrow: boolean) => {
      const { f, dormerId } = scene(0);
      const hole = Object.values(f.model.slabOpenings)[0] as SlabOpening;
      const low = Math.min(...hole.outline.map((p) => p.y));
      const outline = [
        { x: 4800, y: low },
        { x: 5200, y: low },
        { x: 5200, y: low + 400 },
        { x: 4800, y: low + 400 },
      ];
      if (narrow) f.run('slabOpening.setOutline', { openingId: hole.id, outline });
      else f.run('selection.delete', { slabOpeningIds: [hole.id] });
      return roofSolidsCut(f.model, f.model.elements[dormerId] as Roof)
        .filter((s) => s.layer === 0)
        .reduce((a, s) => a + polygonsArea([{ outer: s.bottom, holes: [] }]), 0);
    };
    expect(inner(true)).toBeCloseTo(inner(false), 0);
  });

  it('spodní líc vikýře nad stropem je souvislý: bočnice má pod čím skončit', () => {
    const area = (s: ReturnType<typeof scene>) =>
      roofUnderside(s.f.model, s.f.model.elements[s.dormerId] as Roof).reduce(
        (a, r) => a + polygonsArea([{ outer: r.polygon, holes: [] }]),
        0,
      );
    const free = scene(-400);
    expect(area(scene(-400, free.edge - 2400)) / area(free)).toBeGreaterThan(0.99);
  });

  it('nad stropem napojeným na hlavní střechu nemá zateplení ani střecha vikýře', () => {
    const thick = (s: ReturnType<typeof scene>, u: number) => inBand(s.dormer, u - 1, u + 1) / 2;
    const free = scene(-400);
    const y = free.edge - 2400;
    const above = scene(-400, y);
    const upper = thick(above, free.edge - 100);
    expect(thick(free, free.edge - 100)).toBeGreaterThan(upper + 100);
    // Zbylé vrstvy (krytina a podklad) pokračují.
    expect(upper).toBeGreaterThan(50);
  });
});

/** Úseky svislice `u` uvnitř plochy. */
function polygonSpans(p: PlanePolygon, u: number): [number, number][] {
  const zs = [p.outer, ...p.holes]
    .flatMap((r) =>
      r.flatMap((a, i) => {
        const b = r[(i + 1) % r.length]!;
        return a.x > u !== b.x > u ? [a.y + ((b.y - a.y) * (u - a.x)) / (b.x - a.x)] : [];
      }),
    )
    .sort((a, b) => a - b);
  return zs.flatMap((z, i): [number, number][] => (i % 2 ? [] : [[z, zs[i + 1] ?? z]]));
}
