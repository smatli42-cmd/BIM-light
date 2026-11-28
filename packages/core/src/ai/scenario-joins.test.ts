// AI scénář Spojit prvky a zakončení podle střechy (požadavek uživatele 2026-11-28): jen JSON voláními
// nástrojů – stejný výsledek jako nástroj Spojit (E) a tlačítko „Zakončit podle střechy“ v info boxu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface End {
  end: string;
  cut: { kind: string };
  point: { x: number; y: number; z: number };
}

function setup() {
  const c = start();
  const typeId = must(
    c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
  ).id;
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  });
  const beam = (p: Record<string, unknown>) =>
    must(c.ai.call<string[]>('beam.create', { storeyId: c.storeyId, ...p })[0]);
  const ends = (beamId: string) => c.ai.call<End[]>('beam.ends', { beamId });
  return { ...c, roofId: must(roofId), beam, ends };
}

describe('AI scénář: Spojit prvky a zakončení podle střechy', () => {
  it('krokev podle střechy (okap a hřeben), změna přesahu konec posune', () => {
    const c = setup();
    const r = c.beam({
      role: 'rafter',
      start: { x: 3000, y: 500, z: 1300 },
      end: { x: 3000, y: 3500, z: 4300 },
      vAlign: 'bottom',
    });
    c.ai.call('beam.cutToRoof', { beamIds: [r] });
    expect(c.ends(r).map((e) => [e.cut.kind, Math.round(e.point.y)])).toEqual([
      ['roof', -500],
      ['roof', 4000],
    ]);
    c.ai.call('roof.update', { roofIds: [c.roofId], overhang: 700 });
    expect(Math.round(must(c.ends(r)[0]).point.y)).toBe(-700);
  });

  it('sloupek k vaznici, pásek ke sloupku a vaznici, dva trámy do rohu pokosem', () => {
    const c = setup();
    const purlin = c.beam({
      role: 'purlin',
      start: { x: 0, y: 2000, z: 2800 },
      end: { x: 10000, y: 2000, z: 2800 },
      vAlign: 'top',
    });
    const post = c.beam({
      role: 'post',
      start: { x: 3000, y: 2000, z: 0 },
      end: { x: 3000, y: 2000, z: 2000 },
    });
    c.ai.call('beam.trimToElement', { beamIds: [post], targetId: purlin });
    expect(Math.round(must(c.ends(post)[1]).point.z)).toBe(2600);
    const brace = c.beam({
      role: 'brace',
      start: { x: 3200, y: 2000, z: 1700 },
      end: { x: 3800, y: 2000, z: 2300 },
    });
    c.ai.call('beam.trimToElement', { beamIds: [brace], targetId: post });
    c.ai.call('beam.trimToElement', { beamIds: [brace], targetId: purlin });
    const [bs, be] = c.ends(brace);
    expect(Math.round(must(bs).point.x)).toBe(3070);
    expect(Math.round(must(be).point.z)).toBe(2600);
    const a = c.beam({ start: { x: 0, y: 5000, z: 0 }, end: { x: 900, y: 5000, z: 0 } });
    const b = c.beam({ start: { x: 1000, y: 5100, z: 0 }, end: { x: 1000, y: 6000, z: 0 } });
    c.ai.call('beam.joinCorner', { beamId: a, otherId: b });
    expect(must(c.ends(a)[1]).cut.kind).toBe('miter');
    expect(must(c.ends(b)[0]).cut.kind).toBe('miter');
  });
});
