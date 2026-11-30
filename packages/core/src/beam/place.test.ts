import { describe, expect, it } from 'vitest';
import { beamEnds } from '../commands/beam/join.ts';
import { beamProject } from '../testing/beam-fixture.ts';
import type { Beam } from './types.ts';

/** Dům 10 × 8 m (Zdivo 300 dovnitř od čáry – vnější líc 0…10000 × 0…8000, nadezdívka 800), strop, střecha 45°. */
function house() {
  const f = beamProject();
  const typeId = Object.values(f.ed.model.wallTypes).find((t) => t.name === 'Zdivo 300')?.id;
  const walls = f.run('wall.chain', {
    storeyId: f.storeyId,
    typeId,
    points: [
      { x: 0, y: 0 },
      { x: 10000, y: 0 },
      { x: 10000, y: 8000 },
      { x: 0, y: 8000 },
    ],
    closed: true,
    height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 800 } },
  });
  const slabType = Object.values(f.ed.model.slabTypes).find((t) => t.slabFunction === 'structure')?.id;
  const [slab] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: slabType,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    topOffset: 0,
  });
  const [roof] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    fromWalls: { point: { x: 5000, y: 4000 } },
    shape: 'gable',
    slope: 45,
  });
  return { ...f, walls, slab: slab as string, roof: roof as string };
}

const end = (f: ReturnType<typeof house>, id: string, i: number) => beamEnds(f.ed.model, f.get(id))[i]?.point;

describe('požadavek uživatele 2026-11-28 / krov: umístění prvků v půdorysu', () => {
  it('pozednice na zeď: na koruně zdi, k vnitřnímu líci; zvýšení zdi ji posune', () => {
    const f = house();
    const [wp] = f.run('beam.onWall', { wallIds: [f.walls[0]], align: 'inner' });
    const b = f.get(wp as string);
    expect([b.start.z, b.role, b.vAlign]).toEqual([800, 'wallplate', 'bottom']);
    // Spodní zeď: vnější líc y = 0, vnitřní y = 300; pozednice 140 vnitřním lícem na něm → osa y = 230.
    expect(Math.round(b.start.y)).toBe(230);
    f.run('wall.setHeight', {
      wallIds: [f.walls[0]],
      height: { baseOffset: 0, top: { kind: 'height', value: 1000 } },
    });
    expect(f.get(wp as string).start.z).toBe(1000);
  });

  it('vaznice pod krokvemi: horní líc na spodním líci nosné vrstvy; změna sklonu ji posune', () => {
    const f = house();
    const id = f.beam({
      role: 'purlin',
      start: { x: 0, y: 2000, z: 0 },
      end: { x: 10000, y: 2000, z: 0 },
      vAlign: 'top',
      underRoof: f.roof,
    });
    const z1 = f.get(id).start.z;
    // Ref. čára na vnějším líci zdi (y = 0) ve výšce vršku zdi 800: 800 + 2000 × tg 45°.
    expect(Math.round(z1)).toBe(2800);
    f.run('roof.update', { roofIds: [f.roof], slope: 40 });
    expect(f.get(id).start.z).toBeLessThan(z1);
  });

  it('sloupek bodem: spodek na stropu, vršek připojený k vaznici – sleduje její posun', () => {
    const f = house();
    const purlin = f.beam({
      role: 'purlin',
      start: { x: 0, y: 2000, z: 2900 },
      end: { x: 10000, y: 2000, z: 2900 },
      vAlign: 'top',
    });
    const [post] = f.run('beam.post', { storeyId: f.storeyId, point: { x: 3000, y: 2000 }, topId: purlin });
    expect(Math.round(end(f, post as string, 0)?.z ?? -1)).toBe(0);
    expect(Math.round(end(f, post as string, 1)?.z ?? -1)).toBe(2700);
    f.run('beam.move', { beamIds: [purlin], vector: { x: 0, y: 0, z: 200 } });
    expect(Math.round(end(f, post as string, 1)?.z ?? -1)).toBe(2900);
  });

  it('pásek mezi sloupkem a vaznicí: na střed sloupku, 45°, výška napojení 1800 (pokyn 2026-11-30), konce u lícu', () => {
    const f = house();
    const purlin = f.beam({
      role: 'purlin',
      start: { x: 0, y: 2000, z: 2900 },
      end: { x: 10000, y: 2000, z: 2900 },
      vAlign: 'top',
    });
    const [post] = f.run('beam.post', { storeyId: f.storeyId, point: { x: 3000, y: 2000 }, topId: purlin });
    const [brace] = f.run('beam.brace', { postId: post, purlinId: purlin, side: -1 });
    const b = f.get(brace as string) as Beam;
    expect(b.start.y).toBe(2000);
    expect([b.start.x, b.end.x]).toEqual([2930, 2114.9]);
    expect(Math.round(b.end.z)).toBe(2700);
    expect(Math.round(b.end.z - b.start.z)).toBe(815);
    expect(f.ed.execute('beam.brace', { postId: post, purlinId: purlin, angle: 85 }).ok).toBe(false);
  });

  it('párová kleština mezi krokvemi a krokev klikem do střechy (od okapu ke hřebeni)', () => {
    const f = house();
    const [a] = f.run('beam.rafterAt', { roofId: f.roof, point: { x: 2500, y: 1000 } });
    const [b] = f.run('beam.rafterAt', { roofId: f.roof, point: { x: 2500, y: 7000 } });
    const ra = f.get(a as string);
    expect(Math.round(ra.start.y)).toBe(-500);
    expect(Math.round(ra.end.y)).toBe(4000);
    expect(ra.startCut?.kind).toBe('roof');
    const pair = f.run('beam.collarPair', { rafterIds: [a, b], z: 2400 });
    expect(pair).toHaveLength(2);
    const xs = pair.map((id) => f.get(id).start.x).sort((p, q) => p - q);
    expect(xs).toEqual([2430, 2570]);
    expect(f.ed.execute('beam.collarPair', { rafterIds: [a, b], z: 9000 }).ok).toBe(false);
  });
});
