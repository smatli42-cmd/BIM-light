// Předmět – volný nábytek P1 (docs/STAV-predmety.md, akceptační list 1–4, 7).
import { describe, expect, it } from 'vitest';
import type { Model } from '../model/types.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import type { Detail } from '../style/types.ts';
import { itemOutline } from './frame.ts';
import { TEMPLATES } from './templates/index.ts';
import { fullParams, paramsProblem } from './templates/spec.ts';

const N = 'STAV-predmety P1';
const withDetail = (m: Model, viewId: string, detail: Detail): Model => {
  const v = m.views[viewId]!;
  return { ...m, views: { ...m.views, [viewId]: { ...v, local: { ...v.local, detail } } } };
};
const lines = (m: Model, viewId: string, id: string) =>
  drawView(m, viewId).primitives.filter((p) => p.source.elementId === id && p.kind === 'line');

function placed(template: string, extra: Record<string, unknown> = {}) {
  const f = fixture();
  const [id] = f.run('item.place', { template, storeyId: f.storeyId, point: { x: 0, y: 0 }, ...extra });
  return { f, id: id as string };
}

describe(`${N}: šablony`, () => {
  it(`${N} 3: výchozí parametry každé šablony projdou kontrolou a tvar má kladné rozměry`, () => {
    for (const t of Object.values(TEMPLATES)) {
      expect(paramsProblem(t, {}), t.id).toBeNull();
      const s = t.build(fullParams(t));
      expect(s.width * s.depth * s.height, t.id).toBeGreaterThan(0);
      expect(s.boxes.length, t.id).toBeGreaterThan(0);
      for (const d of ['coarse', 'medium', 'fine'] as const) {
        expect(s.plan[d].length, `${t.id} ${d}`).toBeGreaterThan(0);
        expect(s.front[d].length, `${t.id} front ${d}`).toBeGreaterThan(0);
        expect(s.side[d].length, `${t.id} side ${d}`).toBeGreaterThan(0);
      }
      // Podrobnější značka má aspoň tolik čar jako hrubší.
      expect(s.plan.fine.length).toBeGreaterThanOrEqual(s.plan.medium.length);
      expect(s.plan.medium.length).toBeGreaterThanOrEqual(s.plan.coarse.length);
    }
  });

  it(`${N} 3: neplatné parametry – česká chyba (výška sedu nad výškou, mimo rozsah, neznámý klíč, židle k délce)`, () => {
    expect(paramsProblem(TEMPLATES.chair, { seat: 600, height: 700 })).toMatch(/výška sedu musí být/);
    expect(paramsProblem(TEMPLATES.chair, { width: 2000 })).toMatch(/Šířka 2000 mimo rozsah 350 – 700 mm/);
    expect(paramsProblem(TEMPLATES.chair, { color: 1 })).toMatch(/neznámý parametr color/);
    expect(paramsProblem(TEMPLATES.table, { width: 800, chairs: 8 })).toMatch(/nevejde/);
    expect(paramsProblem(TEMPLATES.table, { legs: 'tri' })).toMatch(/povolené hodnoty/);
  });
});

describe(`${N}: příkazy`, () => {
  it(`${N} 1: item.place ze šablony založí typ Židle, druhé vložení použije týž typ, jeden krok Zpět`, () => {
    const { f, id } = placed('chair');
    const it = f.model.items[id]!;
    const type = f.model.itemTypes[it.typeId]!;
    expect(type).toMatchObject({ name: 'Židle', mark: 'Ž1', source: { template: 'chair' } });
    expect(it.params).toMatchObject({ width: 450, depth: 520, height: 850 });
    expect(type.materials['frame']).toBeTruthy();
    const [second] = f.run('item.place', {
      template: 'chair',
      storeyId: f.storeyId,
      point: { x: 1000, y: 0 },
    });
    expect(f.model.items[second!]!.typeId).toBe(it.typeId);
    expect(Object.keys(f.model.itemTypes)).toHaveLength(1);
    f.editor.undo();
    expect(f.model.items[second!]).toBeUndefined();
    expect(f.model.items[id]).toBeTruthy();
  });

  it(`${N} 2: parametry u kusu – item.update změní jen tento kus, typ a druhý kus zůstanou`, () => {
    const { f, id } = placed('chair');
    const [b] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: { x: 1000, y: 0 } });
    f.run('item.update', { itemId: id, params: { width: 500 } });
    const t = f.model.itemTypes[f.model.items[id]!.typeId]!;
    expect(f.model.items[id]!.params['width']).toBe(500);
    expect(f.model.items[b!]!.params['width']).toBe(450);
    expect(t.params['width']).toBe(450);
    expect(Object.keys(f.model.itemTypes)).toHaveLength(1);
    // Výchozí parametry typu platí pro nové kusy.
    f.run('itemType.update', { typeId: t.id, params: { width: 480 } });
    const [c] = f.run('item.place', { typeId: t.id, storeyId: f.storeyId, point: { x: 2000, y: 0 } });
    expect(f.model.items[c!]!.params['width']).toBe(480);
    expect(f.model.items[b!]!.params['width']).toBe(450);
  });

  it(`${N} 3: příkaz odmítne neplatné parametry česky a model nezmění`, () => {
    const { f, id } = placed('chair');
    const r = f.editor.execute('item.update', { itemId: id, params: { seat: 900 } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toMatch(/Výška sedu 900 mimo rozsah|výška sedu/);
    expect(f.model.items[id]!.params['seat']).toBe(450);
  });

  it(`${N} 1: typ s vloženými kusy smazat nejde; duplikát dostane další označení`, () => {
    const { f, id } = placed('table');
    const typeId = f.model.items[id]!.typeId;
    expect(f.editor.execute('itemType.delete', { typeId }).ok).toBe(false);
    const [copy] = f.run('itemType.duplicate', { typeId });
    expect(f.model.itemTypes[copy!]!.mark).toBe('S2');
    f.run('item.delete', { itemIds: [id] });
    f.run('itemType.delete', { typeId });
    expect(f.model.itemTypes[typeId]).toBeUndefined();
  });

  it(`${N} 7: natočení, zrcadlení a posun – obrys kusu v půdorysu`, () => {
    const { f, id } = placed('chair', { point: { x: 1000, y: 1000 } });
    // Čelo k −y: zadní hrana na y = 1000, čelo na y = 1000 − 520.
    const ys = () => itemOutline(f.model, f.model.items[id]!).map((p) => Math.round(p.y));
    expect(Math.max(...ys())).toBe(1000);
    expect(Math.min(...ys())).toBe(480);
    f.run('item.update', { itemId: id, rotation: 180 });
    expect(Math.min(...ys())).toBe(1000);
    expect(Math.max(...ys())).toBe(1520);
    f.run('selection.move', { itemIds: [id], vector: { x: 500, y: 0 } });
    expect(f.model.items[id]!.point).toEqual({ x: 1500, y: 1000 });
    f.run('selection.delete', { itemIds: [id] });
    expect(f.model.items[id]).toBeUndefined();
  });
});

describe(`${N}: půdorys ve třech podrobnostech`, () => {
  it(`${N} 4: hrubá = obrys, střední a jemná víc čar; nohy židle jemně čárkovaně`, () => {
    const { f, id } = placed('chair');
    const count = (d: Detail) => lines(withDetail(f.model, f.viewId, d), f.viewId, id).length;
    expect(count('coarse')).toBe(1);
    expect(count('medium')).toBe(2);
    expect(count('fine')).toBe(6);
    const fine = lines(withDetail(f.model, f.viewId, 'fine'), f.viewId, id);
    const legs = fine.filter((p) => p.kind === 'line' && p.source.role === 'předmět hidden');
    expect(legs).toHaveLength(4);
    for (const l of legs) if (l.kind === 'line') expect(l.stroke.lineType).toBe('dashed-fine');
  });

  it(`${N} 4: stůl – střední značka se 4 židlemi, postel jemná s přikrývkou`, () => {
    const { f, id } = placed('table');
    expect(lines(withDetail(f.model, f.viewId, 'medium'), f.viewId, id)).toHaveLength(5);
    const bed = placed('bed');
    const fine = lines(withDetail(bed.f.model, bed.f.viewId, 'fine'), bed.f.viewId, bed.id).length;
    const medium = lines(withDetail(bed.f.model, bed.f.viewId, 'medium'), bed.f.viewId, bed.id).length;
    expect(fine).toBe(medium + 3);
  });
});
