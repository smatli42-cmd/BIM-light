// Řez po kótě a po posunu stěny (STAV-vykon, 3. kolo): počítá se jen to, čeho se změna týká, a výsledek je vždy
// týž jako výpočet od začátku.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { houseEditor } from '../draw-cache/house.ts';
import { sequentialIds } from '../ids/index.ts';
import { DRAWN_PARTS } from '../memo/model-parts.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample, SAMPLES } from '../samples/index.ts';
import { cachedCutRows } from '../section-dim/value.ts';
import { trackModel } from '../solids-3d/scene-track.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { sectionContent } from './content.ts';
import { buildBody, drawSection } from './draw.ts';
import type { Section } from './types.ts';

const P = 'STAV-vykon / řez';
/** Týž obsah bez společných objektů: žádná mezipaměť ho nezná. */
const fresh = (m: Model): Model => JSON.parse(JSON.stringify(m)) as Model;
const sec = (m: Model, id: string) => m.sections[id] as Section;
/** Ukázky s podhledy v řezu (výkres podhledů přidává do řezu záclonu, svit a masky). */
const CEILINGS = SAMPLES.filter((s) => s.key.startsWith('podhled')).map((s) => s.key);
const sample = (key: string) => {
  if (key === 'kusy') return kindsScene().model;
  const s = findSample(key);
  if (!s) throw new Error(`Ukázka ${key} chybí`);
  return buildSample(s, sequentialIds());
};
/** Kresba a obsah řezu, a kontrola proti výpočtu od začátku. */
function checked(m: Model, id: string) {
  const all = (x: Model) => [drawSection(x, id), cachedCutRows(x, sec(x, id))];
  const now = all(m);
  expect(now).toEqual(all(fresh(m)));
  return now;
}

describe(`${P}: po kótě se stavba řezu nepočítá`, () => {
  it(`${P}: kóta řezu, jeho popiska a posun jiného řezu nechají stavbu být; kresba sedí i po Zpět a Znovu`, () => {
    const h = houseEditor();
    const first = checked(h.editor.model, h.sectionId);
    const other = Object.values(h.editor.model.sections).find((s) => s.id !== h.sectionId)!;
    const steps: [string, Record<string, unknown>][] = [
      [
        'draft.create',
        { sectionId: h.sectionId, shape: { kind: 'text', at: { x: 0, y: 2500 }, text: 'Šatna' } },
      ],
      ['selection.move', { sectionIds: [other.id], vector: { x: 70, y: 70 } }],
      ['view.setScale', { viewId: h.viewId, scale: 20 }],
    ];
    const seen = steps.map(([name, args]) => {
      const m = h.run(name, args);
      const before = workCounts();
      drawSection(m, h.sectionId);
      cachedCutRows(m, sec(m, h.sectionId));
      const work = workSince(before);
      expect([name, work.sectionBody, work.sectionContent, work.sectionCut, work.sectionFurniture]).toEqual([
        name,
        ...[0, 0, 0, 0],
      ]);
      return checked(m, h.sectionId);
    });
    expect(seen[0]).not.toEqual(first);
    steps.forEach(() => h.editor.undo());
    expect(checked(h.editor.model, h.sectionId)).toEqual(first);
    steps.forEach(() => h.editor.redo());
    expect(checked(h.editor.model, h.sectionId)).toEqual(seen.at(-1));
  });

  it.each(['kusy', 'dum', 'dum-podkrovi', 'vikyr', 'zaklady-dum', 'skryti-pohled', ...CEILINGS])(
    `${P}: stavba řezu nečte části, jejichž změnu přeskočí (%s)`,
    (key) => {
      const m = sample(key);
      for (const s of Object.values(m.sections)) {
        const { model, reads } = trackModel(m);
        buildBody(model, s, true);
        sectionContent(model, s);
        const parts = new Set([...reads.keys()].map((k) => k.split('/')[0]));
        expect(DRAWN_PARTS.filter((p) => parts.has(p))).toEqual([]);
      }
    },
    60_000,
  );
});

describe(`${P}: výkres podhledů`, () => {
  it(`${P}: řez nakreslený před výkresem podhledů dostane záclonu a svit hned, po Zpět o ně přijde`, () => {
    const registry = createCoreRegistry();
    const editor = new Editor(sample('podhledy-vykres'), { registry, newId: sequentialIds(77) });
    const run = (name: string, args: unknown) =>
      expect(editor.execute(name, args)).toMatchObject({ ok: true });
    const ids = () => Object.keys(editor.model.sections);
    const draw = (m = editor.model) => ids().map((id) => drawSection(m, id));
    const curtains = () =>
      draw().flatMap((d) => d.primitives.filter((p) => p.source.role === 'záclona v řezu')).length;
    run('section.create', { start: { x: -1000, y: 2500 }, end: { x: 9000, y: 2500 }, scale: 50 });
    expect(curtains()).toBe(0);
    const view = Object.values(editor.model.views).find((v) => v.kind === 'ceiling')!;
    run('ceiling.createSheet', { viewId: view.id });
    expect(curtains()).toBeGreaterThan(0);
    expect(draw()).toEqual(draw(fresh(editor.model)));
    editor.undo();
    expect(curtains()).toBe(0);
    editor.redo();
    expect(draw()).toEqual(draw(fresh(editor.model)));
  });
});

describe(`${P}: po změně prvku`, () => {
  it(`${P}: posun stěny přepočítá jen dotčený nábytek a otvory; Zpět, Znovu i náhled sedí`, () => {
    const h = houseEditor();
    const m0 = h.editor.model;
    const first = checked(m0, h.sectionId);
    const start = workCounts();
    drawSection(fresh(m0), h.sectionId);
    const whole = workSince(start);
    const before = workCounts();
    const moved = h.run('selection.move', { wallIds: [h.wallId], vector: { x: 210, y: 130 } });
    drawSection(moved, h.sectionId);
    const work = workSince(before);
    expect(work.sectionBody).toBe(1);
    expect(work.sectionFurniture).toBeLessThan(whole.sectionFurniture / 2);
    expect(work.sectionHole).toBeLessThan(whole.sectionHole);
    const after = checked(moved, h.sectionId);
    expect(after).not.toEqual(first);
    h.editor.undo();
    expect(checked(h.editor.model, h.sectionId)).toEqual(first);
    h.editor.redo();
    expect(checked(h.editor.model, h.sectionId)).toEqual(after);
  });

  it.each(['dum', 'dum-podkrovi', 'vikyr', 'kusy'])(
    `${P}: po změně kteréhokoli druhu prvku je kresba jako od začátku (%s)`,
    (key) => {
      let m = sample(key);
      const views = Object.values(m.sections)
        .slice(0, 2)
        .map((s) => s.id);
      views.forEach((id) => drawSection(m, id));
      // Od každého druhu jeden prvek pryč (deska, střecha, stěna…): kdo na něm závisel, musí se přepočítat.
      const kinds = new Map(Object.values(m.elements).map((e) => [e.category, e.id]));
      for (const id of kinds.values()) {
        const { [id]: gone, ...elements } = m.elements;
        expect(gone).toBeDefined();
        m = { ...m, elements };
        for (const v of views) expect(drawSection(m, v)).toEqual(drawSection(fresh(m), v));
      }
      for (const part of ['items', 'cabinets', 'worktops'] as const) {
        const [id] = Object.keys(m[part] ?? {});
        if (!id) continue;
        const { [id]: _, ...rest } = m[part] as Record<string, never>;
        m = { ...m, [part]: rest };
        for (const v of views) expect(drawSection(m, v)).toEqual(drawSection(fresh(m), v));
      }
    },
    120_000,
  );

  it(`${P}: řez posunutý, s jiným stylem nebo hloubkou má novou kresbu hned`, () => {
    const h = houseEditor();
    let last = checked(h.editor.model, h.sectionId);
    for (const [name, args] of [
      ['selection.move', { sectionIds: [h.sectionId], vector: { x: 900, y: 900 } }],
      ['section.update', { sectionId: h.sectionId, scale: 20 }],
      ['section.update', { sectionId: h.sectionId, depth: 1500 }],
    ] as const) {
      const next = checked(h.run(name, args), h.sectionId);
      expect(next, name).not.toEqual(last);
      last = next;
    }
  });
});

describe(`${P}: skrytá čára`, () => {
  it(`${P}: skrytí a vrácení čáry v řezu nechá stavbu být (STAV-skryt-caru)`, () => {
    const { editor: house, sectionId } = houseEditor();
    // Vlastní kopie domu: společný model mohly předchozí testy z mezipaměti vytlačit.
    const editor = new Editor(fresh(house.model), {
      registry: createCoreRegistry(),
      newId: sequentialIds(9),
    });
    const h = { editor, sectionId };
    const first = checked(h.editor.model, h.sectionId);
    const edge = drawSection(h.editor.model, h.sectionId).primitives.find((p) => p.source.role === 'obrys')!;
    const [a, b] = edge.kind === 'line' ? edge.points : [];
    const at = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
    const from = workCounts();
    expect(h.editor.execute('view.hideLine', { viewId: h.sectionId, at }).ok).toBe(true);
    drawSection(h.editor.model, h.sectionId);
    expect(workSince(from).sectionBody).toBe(0);
    expect(checked(h.editor.model, h.sectionId)).not.toEqual(first);
    expect(h.editor.execute('view.unhideLines', { viewId: h.sectionId }).ok).toBe(true);
    expect(checked(h.editor.model, h.sectionId)).toEqual(first);
  });
});
