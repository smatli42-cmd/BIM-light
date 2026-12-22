import { describe, expect, it } from 'vitest';
import { project } from '../../clipboard/testing.ts';
import type { CustomTemplate, PartDef } from '../../item-template/custom-types.ts';
import { evaluateDraft, outlineFrame, outlineOfPart } from '../../item-template/edit/index.ts';
import { SHELF_TABLE } from '../../samples/shelf-table-def.ts';
import { parseProject, serializeProject } from '../../persistence/project-file.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';

const P = 'navrh-p2b-sablony PS7';

function start() {
  const { editor: e } = project(1);
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r;
  };
  const id = run('itemTemplate.create', { definition: SHELF_TABLE }).created[0] ?? '';
  const t = () => e.model.itemTemplates[id] as CustomTemplate;
  const part = (p: string) => t().parts.find((x) => x.id === p) as PartDef;
  const board = SHELF_TABLE.parts[0]?.id ?? '';
  run('itemTemplate.setPart', { id, partId: board, kind: 'extrusion' });
  const open = () => run('itemTemplate.editOutline', { id, partId: board }).created[0] ?? '';
  /** Kresba bloku nahrazená křivkou. */
  const draw = (blockId: string, points: [number, number][], bulges?: number[]) => {
    const old = paperDrafts(e.model, 'block', blockId).map((d) => d.id);
    if (old.length) run('draft.delete', { draftIds: old });
    const path = {
      points: points.map(([x, y]) => ({ x, y })),
      bulges: bulges ?? points.map(() => 0),
      closed: true,
    };
    run('draft.create', { blockId, shape: { kind: 'polyline', path } });
  };
  const apply = (blockId: string) => e.execute('itemTemplate.applyOutline', { id, partId: board, blockId });
  return { e, run, id, t, part, board, open, draw, apply };
}

/** Zkosený roh vpředu vlevo (v kresbě vlevo dole). */
const CUT: [number, number][] = [
  [300, 0],
  [1200, 0],
  [1200, 600],
  [0, 600],
  [0, 200],
];

describe(`${P}: obrys dílu v Editoru 2D`, () => {
  it(`${P}: kresba začíná obrysem ve velikosti dílu, rám nese jména měr a ostatní díly`, () => {
    const s = start();
    const p = s.part(s.board);
    expect(outlineOfPart(s.t(), p)?.points).toHaveLength(4);
    const f = outlineFrame(s.t(), p);
    expect(f).toMatchObject({
      view: 'plan',
      w: { value: 1200, key: 'šířka' },
      h: { value: 600, key: 'hloubka' },
    });
    expect(f?.others.length).toBeGreaterThanOrEqual(4);
    const b = s.open();
    expect(paperDrafts(s.e.model, 'block', b)).toHaveLength(1);
  });

  it(`${P}: obrys z funkce a odsazení (navrh-3d-tvary T3) jde otevřít i překreslit`, () => {
    const s = start();
    const roundRect = [1200, 600, 100];
    for (const contour of [{ roundRect }, { offset: { roundRect }, by: 20 }]) {
      const shape = { kind: 'extrusion', axis: 'z', fit: 'stretch', contour };
      s.run('itemTemplate.setPart', { id: s.id, partId: s.board, shape });
      const c = outlineOfPart(s.t(), s.part(s.board));
      const [xs, ys] = [c?.points.map((q) => q.x) ?? [], c?.points.map((q) => q.y) ?? []];
      expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([0, 1200, 0, 600]);
    }
    const b = s.open();
    s.draw(b, CUT);
    expect(s.apply(b).ok).toBe(true);
    expect(s.part(s.board).shape).toMatchObject({ contour: { points: expect.any(Array) as unknown } });
  });

  it(`${P}: nakreslený obrys se uloží do dílu, čelo je dole, blok zmizí a natáhne se s mírou`, () => {
    const s = start();
    const b = s.open();
    s.draw(b, CUT);
    expect(s.apply(b).ok).toBe(true);
    expect(s.e.model.blocks[b]).toBeUndefined();
    expect(Object.values(s.e.model.drafts).filter((d) => d.owner.kind === 'block')).toEqual([]);
    const front = (w: number) => {
      const solid = evaluateDraft(s.t(), { šířka: w }).solids.find((x) => x.part === s.board);
      const pts = (solid?.pieces ?? []).flatMap((q) => q.a);
      const y = Math.max(...pts.map((q) => q.y));
      return Math.min(...pts.filter((q) => Math.abs(q.y - y) < 0.1).map((q) => q.x));
    };
    expect(front(1200)).toBeCloseTo(300, 1);
    expect(front(1800)).toBeCloseTo(450, 1);
  });

  it(`${P}: Hotovo beze změny obrys v datech nepřepíše`, () => {
    const s = start();
    const before = s.part(s.board);
    expect(s.apply(s.open()).ok).toBe(true);
    expect(s.part(s.board)).toEqual(before);
  });

  it(`${P}: oblouk se po změně výchozí míry otevře natažený a bez hran`, () => {
    const s = start();
    const b = s.open();
    // Půlkruhové čelo vpravo: 300 mm poloměr.
    s.draw(
      b,
      [
        [0, 0],
        [900, 0],
        [900, 600],
        [0, 600],
      ],
      [0, 1, 0, 0],
    );
    expect(s.apply(b).ok).toBe(true);
    s.run('itemTemplate.setParam', { id: s.id, key: 'šířka', default: 1800 });
    const c = outlineOfPart(s.t(), s.part(s.board));
    expect(Math.max(...(c?.points ?? []).map((q) => q.x))).toBeCloseTo(1800, 0);
    expect(c?.points.length).toBeGreaterThan(6);
    expect(c?.bulges.filter((x) => x > 0).length).toBeGreaterThan(3);
  });

  it(`${P}: otevřený obrys ani otvor neprojde a šablona se nezmění`, () => {
    const s = start();
    const b = s.open();
    s.run('draft.create', { blockId: b, shape: { kind: 'circle', center: { x: 600, y: 300 }, radius: 50 } });
    const before = s.t();
    const hole = s.apply(b);
    expect(!hole.ok && hole.error.message).toContain('Výřez');
    const old = paperDrafts(s.e.model, 'block', b).map((d) => d.id);
    s.run('draft.delete', { draftIds: old });
    s.run('draft.create', { blockId: b, shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 500, y: 0 } } });
    const open = s.apply(b);
    expect(!open.ok && open.error.message).toContain('není uzavřený');
    expect(s.t()).toBe(before);
  });

  it(`${P}: projekt uložený při kreslení obrysu se otevře bez pracovního bloku`, () => {
    const s = start();
    const b = s.open();
    const r = parseProject(serializeProject(s.e.model));
    if (!r.ok) throw new Error(r.error);
    expect(r.model.blocks[b]).toBeUndefined();
    expect(Object.values(r.model.drafts).filter((d) => d.owner.kind === 'block')).toEqual([]);
    expect(r.issues).toEqual([]);
  });

  it(`${P}: kvádr obrys nemá – hláška řekne, co udělat`, () => {
    const s = start();
    const leg = s.t().parts.find((x) => x.shape.kind === 'box')?.id;
    const r = s.e.execute('itemTemplate.editOutline', { id: s.id, partId: leg });
    expect(!r.ok && r.error.message).toContain('není vytažený obrys');
  });
});
