import { describe, expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import { allBeams } from '../beam/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { Slab } from '../slab/types.ts';

function project() {
  const p = beamProject();
  const typeId = Object.keys(p.ed.model.wallTypes)[0] as string;
  const wall = (x: number) =>
    p.run('wall.create', {
      storeyId: p.storeyId,
      typeId,
      path: { kind: 'line', start: { x, y: 0 }, end: { x, y: 3000 } },
    })[0] as string;
  const w = (id: string) => p.ed.model.elements[id] as Wall;
  const walls = () => Object.values(p.ed.model.elements).filter((e) => e.category === 'wall') as Wall[];
  return { ...p, wall, w, walls };
}

describe('pravidla-interakce / přesun a kopie s pomocnou čarou – pro všechny prvky', () => {
  it('pravidla-interakce / přesun a kopie 2: přesun a kopie stěny o napsanou vzdálenost; v půdorysu se nemění Z', () => {
    const { run, wall, w, walls } = project();
    const a = wall(0);
    run('selection.move', { wallIds: [a], vector: { x: 500, y: 0 } });
    expect(w(a).path.start.x).toBe(500);
    const [c] = run('selection.copy', { wallIds: [a], vector: { x: 1000, y: 0 } });
    expect(w(c as string).path.start.x).toBe(1500);
    expect(w(c as string).height).toEqual(w(a).height);
    expect(walls()).toHaveLength(2);
  });

  it('pravidla-interakce / přesun a kopie 2: přesun a kopie trámu o vzdálenost (i svisle v řezu)', () => {
    const { run, beam, get } = project();
    const id = beam({ start: { x: 0, y: 0, z: 2000 }, end: { x: 4000, y: 0, z: 2000 } });
    run('selection.move', { beamIds: [id], vector: { x: 0, y: 900 } });
    expect(get(id).start).toEqual({ x: 0, y: 900, z: 2000 });
    const [c] = run('selection.copy', { beamIds: [id], vector: { x: 0, y: 0, z: 600 } });
    expect(get(c as string).start).toEqual({ x: 0, y: 900, z: 2600 });
  });

  it('pravidla-interakce / přesun a kopie 2: kóta – posun posune jen kótovací čáru, kopie jen s kótovanými prvky', () => {
    const { ed, run, wall, viewId } = project();
    const a = wall(0);
    const b = wall(4000);
    const [dim] = run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: a, face: 'ref' },
        { wallId: b, face: 'ref' },
      ],
      viewId,
    });
    const d0 = ed.model.dimensions[dim as string];
    run('selection.move', { dimensionIds: [dim], vector: { x: 0, y: 700 } });
    const d1 = ed.model.dimensions[dim as string];
    expect(d1?.kind === 'linear' && d0?.kind === 'linear' && Math.abs(d1.offset - d0.offset)).toBe(700);
    expect(ed.execute('selection.copy', { dimensionIds: [dim], vector: { x: 0, y: 5000 } }).ok).toBe(false);
    const made = run('selection.copy', { wallIds: [a, b], dimensionIds: [dim], vector: { x: 0, y: 5000 } });
    const copyDim = made.map((id) => ed.model.dimensions[id]).find((d) => !!d);
    expect(copyDim?.kind === 'linear' && copyDim.refs.map((r) => 'wallId' in r && r.wallId)).toEqual(
      made.slice(0, 2),
    );
  });

  it('pravidla-interakce / přesun a kopie 4: vícenásobná kopie 3× = 3 nové prvky (od originálu)', () => {
    const { run, wall, walls } = project();
    const a = wall(0);
    const made = run('selection.copy', {
      wallIds: [a],
      vectors: [
        { x: 1000, y: 0 },
        { x: 2000, y: 0 },
        { x: 3000, y: 0 },
      ],
    });
    expect(made).toHaveLength(3);
    expect(walls().map((x) => x.path.start.x)).toEqual([0, 1000, 2000, 3000]);
  });

  it('pravidla-interakce / přesun a kopie 5: pole 6 × 4200 (rozteč) a 6 kopií na 4200 (rozdělit)', () => {
    const xs = (m: ReturnType<typeof project>) => allBeams(m.ed.model).map((b) => b.start.x);
    const p1 = project();
    const id1 = p1.beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 3000, z: 0 } });
    p1.run('selection.copyArray', { beamIds: [id1], vector: { x: 4200, y: 0 }, count: 6 });
    expect(xs(p1)).toEqual([0, 4200, 8400, 12600, 16800, 21000, 25200]);
    const p2 = project();
    const id2 = p2.beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 3000, z: 0 } });
    p2.run('selection.copyArray', {
      beamIds: [id2],
      vector: { x: 4200, y: 0 },
      count: 6,
      mode: 'distribute',
    });
    expect(xs(p2)).toEqual([0, 700, 1400, 2100, 2800, 3500, 4200]);
  });

  it('pravidla-interakce / přesun a kopie 8: Undo vrátí celou operaci (stěny i trámy jedním krokem)', () => {
    const { ed, run, wall, beam } = project();
    const a = wall(0);
    const t = beam({ start: { x: 0, y: 0, z: 2500 }, end: { x: 0, y: 3000, z: 2500 } });
    const before = Object.keys(ed.model.elements).length;
    run('selection.copyArray', { wallIds: [a], beamIds: [t], vector: { x: 1000, y: 0 }, count: 3 });
    expect(Object.keys(ed.model.elements).length).toBe(before + 6);
    ed.undo();
    expect(Object.keys(ed.model.elements).length).toBe(before);
  });

  it('pravidla-interakce / přesun a kopie 7: posun narážející na zamčenou kótu se odmítne s vysvětlením', () => {
    const { ed, run, wall, w, viewId } = project();
    const a = wall(0);
    const b = wall(4000);
    const [dim] = run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: a, face: 'ref' },
        { wallId: b, face: 'ref' },
      ],
      viewId,
    });
    run('dimension.setLocked', { dimensionId: dim, locked: true });
    const r = ed.execute('selection.move', { wallIds: [a], vector: { x: 300, y: 0 } });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.code).toBe('lock-violation');
    expect(!r.ok && r.error.message.length).toBeGreaterThan(5);
    expect(w(a).path.start.x).toBe(0);
    // Posun obou kótovaných stěn zámek nerozbije.
    expect(ed.execute('selection.move', { wallIds: [a, b], vector: { x: 300, y: 0 } }).ok).toBe(true);
  });

  it('pravidla-interakce / přesun a kopie 3: svislý posun v řezu zvedne desku i stěnu (odsazení od podlaží)', () => {
    const { ed, run, wall, w, storeyId } = project();
    const a = wall(0);
    const slabTypeId = Object.keys(ed.model.slabTypes)[0];
    const [s] = run('slab.create', {
      storeyId,
      typeId: slabTypeId,
      rect: { a: { x: 0, y: 0 }, b: { x: 3000, y: 3000 } },
    });
    const top0 = (ed.model.elements[s as string] as Slab).topOffset;
    const base0 = w(a).height.baseOffset;
    run('selection.move', { wallIds: [a], slabIds: [s], vector: { x: 0, y: 0, z: 200 } });
    expect((ed.model.elements[s as string] as Slab).topOffset).toBe(top0 + 200);
    expect(w(a).height.baseOffset).toBe(base0 + 200);
  });
});
