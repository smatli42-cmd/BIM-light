// Číslo v kótě = co je na výkrese (revize 30. 12. 2026, schválné chyby ve výpočtu): natočená stěna, řady celé stěny,
// zarovnání řad a kóty k prvkům, které mění místo.
import { describe, expect, it } from 'vitest';
import { dist, vec, type Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { layoutDimension } from './layout.ts';
import { dimensionDefaults } from '../style/dimension-settings.ts';
import { measureDimension } from './measure.ts';

const value = (f: Fixture, id: string) => measureDimension(f.model, f.model.dimensions[id]!);
const dimension = (f: Fixture, a: string, b: string) =>
  f.run('dimension.create', {
    kind: 'linear',
    viewId: f.viewId,
    refs: [
      { wallId: a, face: 'ref' },
      { wallId: b, face: 'ref' },
    ],
  })[0]!;

/** Délka nakreslené kótovací čáry mezi značkami. */
function drawn(m: Model, id: string): number {
  const l = layoutDimension(m, m.dimensions[id]!, 50, dimensionDefaults(m.display.paperSizes))!;
  return dist(l.ticks[0]!.at, l.ticks[1]!.at);
}

describe('základ 4 / kóty: číslo patří k nakreslené čáře', () => {
  it('revize 30. 12. 2026: po natočení stěny měří kóta v místě své čáry, ne uprostřed stěny', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(4000, 0));
    const b = f.line(vec(0, 3000), vec(4000, 3000));
    const id = dimension(f, a, b);
    f.run('dimension.place', { dimensionIds: [id], point: vec(3900, 1000) });
    expect(value(f, id)).toBeCloseTo(3000, 6);
    f.run('wall.moveEndpoint', { wallId: b, end: 'end', point: vec(4000, 3500) });
    expect(value(f, id)).toBeCloseTo(drawn(f.model, id), 6);
    expect(value(f, id)).toBeGreaterThan(3400);
  });

  it.each(['dum', 'koty-oken'])('revize 30. 12. 2026: ukázka %s – každá rovná kóta', (key) => {
    const sample = findSample(key);
    if (!sample) throw new Error(`ukázka ${key} chybí`);
    const m = buildSample(sample, sequentialIds());
    const straight = Object.values(m.dimensions).filter((d) => d.kind === 'linear' && !d.arc);
    expect(straight.length).toBeGreaterThan(3);
    for (const d of straight) expect(measureDimension(m, d)).toBeCloseTo(drawn(m, d.id), 3);
  });
});

describe('Z4 / kóty celé stěny: řetěz dává dohromady celkovou délku', () => {
  /** Stěna se dvěma otvory kdekoli a v libovolném natočení. */
  function scene(at: (x: number, y: number) => Vec2) {
    const f = fixture();
    const top = f.line(at(0, 0), at(8000, 0));
    f.run('opening.create', { wallId: top, offset: 1000, width: 900 });
    f.run('opening.create', { wallId: top, offset: 5000, width: 1500 });
    return { f, top };
  }
  it.each([0, 37, 180, 250])('revize 30. 12. 2026: stěna natočená o %s°', (deg) => {
    const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
    const { f, top } = scene((x, y) => vec(-7000 + x * c - y * s, 4000 + x * s + y * c));
    const ids = f.run('dimension.wholeWall', { wallId: top, viewId: f.viewId });
    const v = ids.map((id) => Math.round(value(f, id) * 100) / 100);
    expect(v).toEqual([1000, 900, 3100, 1500, 1500, 8000]);
  });

  it('revize 30. 12. 2026: otvor u samého konce stěny a dva otvory těsně vedle sebe nedají nulovou kótu', () => {
    const f = fixture();
    const top = f.line(vec(0, 0), vec(6000, 0));
    f.run('opening.create', { wallId: top, offset: 0, width: 900 });
    f.run('opening.create', { wallId: top, offset: 900, width: 1100 });
    const ids = f.run('dimension.wholeWall', { wallId: top, viewId: f.viewId });
    expect(ids.map((id) => Math.round(value(f, id)))).toEqual([900, 1100, 4000, 6000]);
  });
});

describe('kóty 4: zarovnání řad', () => {
  it('revize 30. 12. 2026: zařazení kóty do řady přidá i její dosavadní řadu, cizí řada zůstane', () => {
    const f = fixture();
    const walls = [0, 2000, 4500, 6000, 9000, 9900].map((x) => f.line(vec(x, 0), vec(x, 3000)));
    const ids = walls.slice(1).map((w, i) => dimension(f, walls[i]!, w));
    const place = (id: string, y: number, alignWith?: string) =>
      f.run('dimension.place', { dimensionIds: [id], point: vec(0, y), ...(alignWith && { alignWith }) });
    ids.forEach((id, i) => place(id, 500 + 100 * i));
    place(ids[1]!, 500, ids[0]);
    place(ids[3]!, 900, ids[2]);
    const group = (i: number) => f.model.dimensions[ids[i]!]!.alignGroupId;
    expect(group(0)).toBe(group(1));
    expect(group(2)).toBe(group(3));
    expect(group(0)).not.toBe(group(2));
    expect(group(4)).toBeNull();
    place(ids[1]!, 900, ids[2]);
    expect(new Set([0, 1, 2, 3].map(group)).size).toBe(1);
    expect(group(4)).toBeNull();
    expect(ids.map((id) => Math.round(value(f, id)))).toEqual([2000, 2500, 1500, 3000, 900]);
  });
});
