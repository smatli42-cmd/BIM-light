import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { roofSolids, roofSolidsCut } from '../roof/solids.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { openingLevels } from '../opening/geometry.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import type { Wall } from '../wall/types.ts';
import type { Element, Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { projectV58toV59 } from './project.ts';

const P = 'prvky stavby 15 / vikýře';

function setup() {
  const newId = sequentialIds();
  const e = new Editor(createEmptyProject(newId), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(e.model.storeys)[0];
  const typeId = Object.values(e.model.roofTypes)[0]?.id;
  const rect = { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } };
  const r = e.execute('roof.create', { storeyId, typeId, rect, shape: 'gable', slope: 45, refOffset: 800 });
  const roofId = r.ok ? (r.created[0] as string) : '';
  const create = (p: Record<string, unknown> = {}) => {
    const d = e.execute('dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600, ...p });
    if (!d.ok) throw new Error(d.error.message);
    return d.created[0] as string;
  };
  return { e, roofId, create };
}

const parts = (m: Model, id: string): Record<string, Element | SlabOpening> =>
  Object.fromEntries(
    [...Object.values(m.elements), ...Object.values(m.slabOpenings)]
      .filter((x) => x.generator?.generatorId === id)
      .map((x) => [x.generator?.key, x]),
  );

describe(`${P}: generátor dílů`, () => {
  it(`${P}: dormer.create vytvoří čelo, bočnice, střechu vikýře a otvor v hlavní střeše; okno v čele`, () => {
    const { e, roofId, create } = setup();
    const id = create();
    const p = parts(e.model, id);
    expect(Object.keys(p).sort()).toEqual(['cheekA', 'cheekB', 'front', 'hole', 'roof']);
    const cheek = p['cheekA'] as Wall;
    expect(cheek.roofBase?.roofId).toBe(roofId);
    expect(cheek.roofAttach?.roofId).toBe(p['roof']?.id);
    const main = e.model.elements[roofId];
    if (main?.category !== 'roof') throw new Error('střecha');
    expect(roofSolidsCut(e.model, main).length).toBeGreaterThan(roofSolids(e.model, main).length);
    expect(Object.values(e.model.openings).filter((o) => o.hostId === p['front']?.id)).toHaveLength(1);
  });

  it(`${P}: bočnice je trojúhelník – vršek pod střechou vikýře, spodek na horním líci hlavní střechy`, () => {
    const { e, create } = setup();
    const id = create();
    const cheek = parts(e.model, id)['cheekA'] as Wall;
    const h = wallHeight(e.model, cheek);
    // Na čele: horní líc hlavní střechy 800 + 600 + 440 (skladba R1 kolmo 311 / cos 45°) = 1840.
    expect(h.bottom).toBeCloseTo(1840, 0);
    expect(h.roofTop?.max).toBeGreaterThan(1840 + 1700);
  });

  it(`${P}: sklon vikýře strmější než hlavní střecha a vikýř mimo rovinu příkaz odmítne`, () => {
    const { create } = setup();
    expect(() => create({ roofTo: 'slope', slope: 45 })).toThrow(/menší než sklon/);
    expect(() => create({ roofTo: 'slope', eaveDistance: 3500 })).toThrow(/nevychází do roviny/);
  });

  it(`${P}: dormer.update šířky přepočítá díly, okna v čele zůstanou uprostřed`, () => {
    const { e, create } = setup();
    const id = create({ width: 3000 });
    const front = () => parts(e.model, id)['front'] as Wall;
    const win = () => Object.values(e.model.openings).find((o) => o.hostId === front().id);
    const mid = () => (win()?.offset ?? 0) + (win()?.width ?? 0) / 2;
    expect(mid()).toBeCloseTo(1500, 0);
    expect(e.execute('dormer.update', { dormerId: id, width: 2400 }).ok).toBe(true);
    expect(front().path.end.x - front().path.start.x).toBeCloseTo(2400, 0);
    expect(mid()).toBeCloseTo(1200, 0);
  });

  it(`${P} / základ 16: ručně upravený díl se zamkne a generátor ho nepřepíše; Vrátit generátoru odemkne`, () => {
    const { e, create } = setup();
    const id = create();
    const cheek = parts(e.model, id)['cheekA'] as Wall;
    expect(
      e.execute('wall.attachRoof', {
        wallIds: [cheek.id],
        roofId: parts(e.model, id)['roof']?.id,
        offset: -50,
      }).ok,
    ).toBe(true);
    expect(e.model.elements[cheek.id]?.generator?.locked).toBe(true);
    e.execute('dormer.update', { dormerId: id, width: 3000 });
    expect(e.model.elements[cheek.id]).toEqual(expect.objectContaining({ path: cheek.path }));
    e.execute('dormer.restore', { dormerId: id });
    expect(e.model.elements[cheek.id]?.generator?.locked).toBe(false);
    expect((e.model.elements[cheek.id] as Wall).path).not.toEqual(cheek.path);
  });

  it(`${P}: dormer.delete smaže díly i okna, střecha se uzavře; smazaná hlavní střecha zruší vikýř`, () => {
    const { e, roofId, create } = setup();
    const id = create();
    e.execute('dormer.delete', { dormerIds: [id] });
    expect(Object.keys(parts(e.model, id))).toHaveLength(0);
    expect(Object.keys(e.model.openings)).toHaveLength(0);
    expect(Object.keys(e.model.slabOpenings)).toHaveLength(0);
    const id2 = create();
    e.execute('selection.delete', { roofIds: [roofId] });
    expect(e.model.dormers[id2]).toBeUndefined();
    expect(Object.keys(parts(e.model, id2))).toHaveLength(0);
  });

  it(`${P}: dormer.detach – díly zůstanou jako samostatné prvky bez generátoru`, () => {
    const { e, create } = setup();
    const id = create();
    const ids = Object.values(parts(e.model, id)).map((x) => x.id);
    e.execute('dormer.detach', { dormerIds: [id] });
    expect(e.model.dormers[id]).toBeUndefined();
    expect(
      ids.every(
        (x) =>
          (e.model.elements[x] ?? e.model.slabOpenings[x]) &&
          !(e.model.elements[x] ?? e.model.slabOpenings[x])?.generator,
      ),
    ).toBe(true);
  });

  it(`${P} / migrace 58 → 59: seznam vikýřů a výměny v krovu zapnuté`, () => {
    const out = projectV58toV59({ roofFrames: { f: { id: 'f', settings: { trimmers: false } } } });
    expect(out['dormers']).toEqual({});
    expect(
      (out['roofFrames'] as Record<string, { settings: { trimmers: boolean } }>)['f']?.settings.trimmers,
    ).toBe(true);
  });
});

describe(`${P}: scéna vikyr`, () => {
  it(`${P} / scéna vikyr: čelo v líci fasády se dvěma francouzskými okny, výměny a krokve vikýře v krovu`, () => {
    const s = findSample('vikyr');
    if (!s) throw new Error('Chybí ukázka vikyr');
    const m = buildSample(s, sequentialIds());
    const [front, back] = Object.values(m.dormers);
    expect(front?.settings.front).toBe('facade');
    const p = parts(m, front?.id ?? '');
    expect(wallHeight(m, p['front'] as Wall).bottom).toBe(0);
    expect(Object.values(m.openings).filter((o) => o.hostId === p['front']?.id)).toHaveLength(2);
    const beams = Object.values(m.elements).filter((x) => x.category === 'beam');
    const roles = (r: string) => beams.filter((b) => b.category === 'beam' && b.role === r);
    expect(roles('trimmer').length).toBeGreaterThanOrEqual(3);
    expect(roles('trimmer').every((b) => b.status === 'new')).toBe(true);
    // Krokve střechy vikýře (vlastní krov) a pozednice přerušená čelem v líci fasády.
    const dormerRoof = p['roof']?.id;
    const frames = Object.values(m.roofFrames).filter((f) => f.roofId === dormerRoof);
    expect(frames).toHaveLength(1);
    expect(roles('wallplate').filter((b) => b.generator?.key?.startsWith('w0.')).length).toBe(2);
    expect(back?.settings.front).toBe('roof');
  });
});

describe('zkouška podkroví 31. 12. / 1: nadezdívka pod čelem vikýře v líci fasády', () => {
  it('stěna připojená ke střeše je na vnitřním líci výš, otvor jde až ke střeše a klín nezbude', () => {
    const { e, roofId, create } = setup();
    const run = (name: string, p: Record<string, unknown>) => {
      const r = e.execute(name, p);
      if (!r.ok) throw new Error(r.error.message);
      return r.created[0] as string;
    };
    const storeyId = Object.keys(e.model.storeys)[0];
    const wallId = run('wall.create', {
      ...{ storeyId, typeId: Object.keys(e.model.wallTypes)[0] },
      ...{ path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 10000, y: 0 } } },
      height: { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value: 800 } },
    });
    run('wall.attachRoof', { wallIds: [wallId], roofId });
    create({ front: 'facade', eaveDistance: 0, frontHeight: 2900, roofTo: 'slope', slope: 10 });
    const wall = e.model.elements[wallId] as Wall;
    const gap = Object.values(e.model.openings).find((o) => o.hostId === wallId);
    if (!gap) throw new Error('chybí přerušení nadezdívky');
    const h = wallHeight(e.model, wall);
    expect(h.top).toBeGreaterThan(900);
    expect(openingLevels(e.model, gap, wall).top).toBeCloseTo(h.top, 1);
    // V šířce čela ze stěny nic nezbylo (dřív trojúhelník nad otvorem).
    const [a, b] = [gap.offset + 1, gap.offset + gap.width - 1];
    const xs = wallSolids(e.model, wall).flatMap((s) => [
      ...(s.mesh ?? []).filter((_, i) => i % 3 === 0),
      ...s.slabs.flatMap((q) => q.shape.flat(2).map((v) => v[0])),
    ]);
    expect(xs.length).toBeGreaterThan(0);
    expect(xs.filter((x) => x > a && x < b)).toEqual([]);
  });
});
