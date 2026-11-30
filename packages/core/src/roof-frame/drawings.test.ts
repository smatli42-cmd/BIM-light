import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';

interface Row {
  id: string;
  role: string;
  position: number;
  typeId: string;
}
interface Table {
  rows: { kind: string; cells: Record<string, string | number> }[];
}

/** Sedlová střecha 10 × 8 m, 45°, krov stojatá stolice (2 plné vazby). */
function krov() {
  const newId = sequentialIds();
  const editor = new Editor(createEmptyProject(newId, 'Krov'), { registry: createCoreRegistry(), newId });
  const call = <T>(name: string, p: unknown = {}): T => {
    const r = editor.query(name, p).ok ? editor.query(name, p) : editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return ('data' in r ? r.data : r.created) as T;
  };
  const storeyId = must(Object.values(editor.model.storeys)[0]).id;
  const c = { ai: { call }, editor, storeyId };
  const typeId = must(
    c.ai.call<{ id: string; name: string }[]>('roofType.list').find((t) => t.name.startsWith('Šikmá')),
  ).id;
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    refOffset: 600,
  });
  c.ai.call('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000 });
  const rows = () => c.ai.call<Row[]>('beam.list', {});
  return { ...c, roofId: must(roofId), rows };
}

const P = 'rozhodnutí 11 / krov S4d';

describe(`${P}: pozice prvků a kusovník (výpis řeziva)`, () => {
  it(`${P} pozice: stejné prvky mají stejné číslo, číslování od pozednic, vaznic a sloupků`, () => {
    const k = krov();
    const r = k.rows();
    const pos = (role: string) => new Set(r.filter((b) => b.role === role).map((b) => b.position));
    expect([...pos('wallplate')]).toEqual([1]);
    expect([...pos('purlin')]).toEqual([2]);
    expect([...pos('post')]).toEqual([3]);
    expect(r.every((b) => b.position > 0)).toBe(true);
    // Běžné krokve mají jednu délku – jedna pozice (krajní ve štítu mohou mít jinou).
    expect(pos('rafter').size).toBeLessThanOrEqual(2);
  });

  it(`${P} kusovník: řádek za pozici – počet kusů, délka kusu, celková délka a objem`, () => {
    const k = krov();
    const t = k.ai.call<Table>('schedule.table', { scheduleId: 'schedule-beam-cut-list' });
    const items = t.rows.filter((x) => x.kind === 'item');
    const posts = must(items.find((x) => x.cells['position'] === 3));
    expect(posts.cells['role']).toBe('Sloupek');
    expect(posts.cells['count']).toBe(4);
    expect(Number(posts.cells['length'])).toBeCloseTo(Number(posts.cells['pieceLength']) * 4, 1);
    const total = must(t.rows.find((x) => x.kind === 'total'));
    expect(total.cells['count']).toBe(k.rows().length);
    const sections = k.ai.call<Table>('schedule.table', { scheduleId: 'schedule-beam-sections' });
    const sum = sections.rows.find((x) => x.kind === 'total')?.cells['volume'];
    expect(Number(sum)).toBeCloseTo(Number(total.cells['volume']), 2);
  });

  it(`${P} výkresy: Půdorys krovu se značkami a popisy, Příčná vazba s kótami a značkami`, () => {
    const k = krov();
    const [viewId, sectionId] = k.ai.call<string[]>('roofFrame.drawings', { roofId: k.roofId });
    const m = k.editor.model;
    const view = must(m.views[must(viewId)]);
    expect(view.name).toBe('Půdorys krovu');
    expect(view.cutPlane).toBeGreaterThan(4000);
    const texts = drawView(m, view.id)
      .primitives.filter((p) => p.kind === 'text')
      .map((p) => (p.kind === 'text' ? p.text : ''));
    expect(texts).toContain('3');
    expect(texts.some((t) => t.startsWith('krokev '))).toBe(true);
    const sec = must(m.sections[must(sectionId)]);
    expect(sec.name).toBe('Příčná vazba');
    // Kóty: pozednice – sloupek – sloupek – pozednice (3) a výšky horních líců (pozednice, vaznice, hambalek).
    expect(Object.values(m.sectionDims).filter((d) => d.sectionId === sec.id)).toHaveLength(3);
    expect(Object.values(m.levelDims).filter((d) => d.sectionId === sec.id)).toHaveLength(3);
    const sTexts = drawSection(m, sec.id)
      .primitives.filter((p) => p.kind === 'text')
      .map((p) => (p.kind === 'text' ? p.text : ''));
    expect(sTexts).toContain('3');
  });

  it(`${P} značky jsou položky stylu – ve výchozím stylu vypnuté`, () => {
    const k = krov();
    const m = k.editor.model;
    const plan = must(Object.values(m.views).find((v) => v.storeyId === k.storeyId));
    const texts = drawView(m, plan.id).primitives.filter(
      (p) => p.kind === 'text' && p.source?.role === 'značka prvku krovu',
    );
    expect(texts).toHaveLength(0);
  });
});
