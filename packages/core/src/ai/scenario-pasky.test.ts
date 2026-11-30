// AI scénář – připomínky uživatele ke krovu 2026-11-29: jen JSON voláními nástrojů stojatá stolice
// (vaznice, sloupek, pásky), změna úhlu a vzdálenosti spoje hotového pásku (beam.setBrace), posun sloupku
// kótou v půdorysu (pásky ho sledují), výška vaznice kótou v řezu, párová kleština a její výška.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface BeamRow {
  id: string;
  role: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  place: { kind: string; angle?: number; footHeight?: number; z?: number } | null;
  brace: { arm?: number; length?: number; error?: string } | null;
}

const P = 'připomínky krov 2026-11-29';

describe(`AI scénář: ${P}`, () => {
  it(`${P} / pásek upravený po vytvoření, sloupek a vaznice umístěné číslem kóty`, () => {
    const c = start();
    const beam = (p: Record<string, unknown>) =>
      must(c.ai.call<string[]>('beam.create', { storeyId: c.storeyId, ...p })[0]);
    const purlin = beam({
      role: 'purlin',
      start: { x: 0, y: 2000, z: 2900 },
      end: { x: 8000, y: 2000, z: 2900 },
      vAlign: 'top',
    });
    const [post] = c.ai.call<string[]>('beam.post', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
      topId: purlin,
    });
    const braces = [1, -1].map((side) =>
      must(c.ai.call<string[]>('beam.brace', { postId: post, purlinId: purlin, side })[0]),
    );
    const row = (id: string) => must(c.ai.call<BeamRow[]>('beam.list').find((b) => b.id === id));
    expect(row(must(braces[0])).place).toMatchObject({ kind: 'brace', angle: 45, footHeight: 1800 });
    expect(row(must(braces[0])).brace).toEqual({ arm: 885.1, length: 1152.8 });

    // Hotový pásek: jiný úhel a výška napojení na sloupek od podlahy (pokyn uživatele 2026-11-30).
    c.ai.call('beam.setBrace', { beamIds: braces, angle: 55, footHeight: 1500 });
    expect(row(must(braces[0])).end.x).toBe(3837);
    expect(row(must(braces[1])).place).toMatchObject({ angle: 55, footHeight: 1500 });
    // Pásek, který by vaznici nezasáhl, příkaz odmítne.
    expect(() => c.ai.call('beam.setBrace', { beamIds: braces, footHeight: 2700 })).toThrow(/nezasáhne/);

    // Sloupek kótou od štítové zdi (čelo vaznice x = 0) na 3500 – pásky jdou s ním.
    const [dim] = c.ai.call<string[]>('dimension.create', {
      viewId: c.viewId,
      kind: 'linear',
      refs: [
        { outline: 'beam', ownerId: purlin, edge: 3 },
        { outline: 'beam', ownerId: post, edge: 3 },
      ],
      offset: -800,
    });
    c.ai.call('dimension.setValue', { dimensionId: dim, value: 3430, moveRef: 1 });
    expect(row(must(post)).start.x).toBe(3500);
    expect(row(must(braces[0])).end.x).toBe(4337);

    // Výška vaznice kótou v řezu: horní líc 3000 nad podlažím – sloupek i pásky ji sledují.
    const [sec] = c.ai.call<string[]>('section.create', {
      start: { x: 3500, y: -500 },
      end: { x: 3500, y: 4000 },
    });
    const [h] = c.ai.call<string[]>('sectionDim.create', {
      sectionId: sec,
      a: { kind: 'storey', storeyId: c.storeyId },
      b: { kind: 'edge', elementId: purlin, edge: 'top' },
      offset: 3000,
    });
    c.ai.call('sectionDim.setValue', { dimId: h, value: 3000 });
    expect(row(purlin).start.z).toBe(3000);
    expect(row(must(braces[0])).end.z).toBe(2800);
    // Výška napojení zůstala, pásek se k vyšší vaznici prodloužil (100 / tg 55° = 70 mm).
    expect(row(must(braces[0])).end.x).toBe(4407);
  });

  it(`${P} / párová kleština: výška hotového páru se změní jedním příkazem`, () => {
    const c = start();
    const rafter = (y: number) =>
      must(
        c.ai.call<string[]>('beam.create', {
          storeyId: c.storeyId,
          role: 'rafter',
          start: { x: 2000, y, z: 0 },
          end: { x: 2000, y: 4000, z: 4000 },
          vAlign: 'bottom',
        })[0],
      );
    const pair = c.ai.call<string[]>('beam.collarPair', { rafterIds: [rafter(0), rafter(8000)], z: 2400 });
    c.ai.call('beam.setCollar', { beamIds: [pair[0]], z: 2800 });
    const rows = c.ai.call<BeamRow[]>('beam.list', { role: 'collar' });
    expect(rows.map((r) => r.start.z)).toEqual([2800, 2800]);
    expect(rows.map((r) => r.place?.z)).toEqual([2800, 2800]);
  });
});
