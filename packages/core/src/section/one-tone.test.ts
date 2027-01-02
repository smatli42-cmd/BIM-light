// Šedý řez ve Studii je jedna plocha (přání uživatele 2027-01-02, zkouška na modelu z praxe): zeď, která není připojená
// a jen sahá do skladby střechy nebo stropu, v ní nemá svůj obrys ani spáru. Projekt a hranice etap beze změny.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { roofFixture } from '../testing/layer-dims-fixture.ts';
import { innerLines, toneDrawing, type ToneDrawing } from '../testing/one-tone-fixture.ts';

const P = 'přání uživatele 2027-01-02 / řez ve Studii je jedna plocha';
const draw = toneDrawing;
const inner = (d: ToneDrawing) => innerLines(d);

/** Je na výkrese obrys zdi v dané svislé čáře ve výšce z? */
const face = (d: ReturnType<typeof draw>, id: Id, x: number, z: number) =>
  d.lines.some(
    (l) =>
      l.role === 'obrys' &&
      l.id === id &&
      Math.abs(l.a.x - x) < 0.1 &&
      Math.abs(l.b.x - x) < 0.1 &&
      Math.min(l.a.y, l.b.y) < z &&
      Math.max(l.a.y, l.b.y) > z,
  );

/** Pultový vikýř 6° s čelem nepřipojeným ke střeše; vršek čela je v půlce skladby střechy. */
function looseFront() {
  const m = buildSample(findSample('okap-vikyre')!, sequentialIds());
  const front = Object.values(m.elements).find(
    (e) =>
      e.category === 'wall' &&
      m.wallTypes[e.typeId]!.name.startsWith('Rámová') &&
      [e.path.start, e.path.end].every((q) => q.y === 0 && q.x < 6000),
  )!;
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const height = { baseOffset: 0, top: { kind: 'height', value: 2780 } };
  const r = ed.execute('wall.setHeight', { wallIds: [front.id], height, detachRoof: true });
  if (!r.ok) throw new Error(r.error.message);
  const sec = Object.values(ed.model.sections).find((s) => s.name === 'Řez okapem podle střechy')!;
  return { m: ed.model, front: front.id, sec: sec.id };
}

describe(P, () => {
  it(`${P}: nepřipojené čelo vikýře nekreslí obrys ve skladbě střechy, mimo ni ho má`, () => {
    const { m, front, sec } = looseFront();
    const d = draw(m, sec, 'Studie');
    expect(inner(d)).toEqual([]);
    // Vnitřní a vnější líc pod střechou zůstanou.
    expect([face(d, front, 2258.5, 2600), face(d, front, 2000, 2600)]).toEqual([true, true]);
    expect(face(d, front, 2258.5, 2750)).toBe(false);
  });

  it(`${P}: v Projektu zůstane obrys zdi i hranice vrstev`, () => {
    const { m, front, sec } = looseFront();
    const d = draw(m, sec, 'Projekt');
    expect(face(d, front, 2258.5, 2750)).toBe(true);
    expect(d.lines.some((l) => l.role === 'hranice vrstvy' && l.id === front)).toBe(true);
  });

  it(`${P}: příčka do šikmé střechy a zeď do rovného stropu – uvnitř plochy není nic`, () => {
    const f = roofFixture();
    const type = f.type('Zdivo 300');
    const height = (value: number) => ({
      ...{ baseStoreyId: f.storeyId, baseOffset: 0 },
      top: { kind: 'height', value },
    });
    const wall = (y: number, h: number) =>
      f.line({ x: 2000, y }, { x: 8000, y }, { typeId: type, height: height(h) });
    const slanted = wall(2500, 3000);
    const flat = wall(5000, 2450);
    const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'ceiling')?.id;
    f.run('slab.create', {
      ...{ storeyId: f.storeyId, typeId, topOffset: 2500 },
      rect: { a: { x: 2000, y: 4000 }, b: { x: 8000, y: 6000 } },
    });
    const d = draw(f.model, f.sec, 'Studie');
    expect(inner(d)).toEqual([]);
    for (const id of [slanted, flat])
      expect(d.lines.some((l) => l.role === 'obrys' && l.id === id)).toBe(true);
  });

  it(`${P}: zeď jiné etapy se stejnou šedou čáru nemá, rozhoduje výplň`, () => {
    const { m, front, sec } = looseFront();
    const wall = m.elements[front]!;
    const status = wall.status === 'new' ? ('existing' as const) : ('new' as const);
    const other = { ...m, elements: { ...m.elements, [front]: { ...wall, status } } };
    expect(inner(draw(other, sec, 'Studie'))).toEqual([]);
  });
});
