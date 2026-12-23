// Ruční úprava značky schodiště a podlaží nad (K5b; doplňky E11, E12 v navrh-schodiste-ai-2-archicad.md):
// zlom na stupni č. a natočený, popis posunutý v osách ramene a otočený, zámek a „obnovit výchozí“; úprava jde
// se schodištěm (posun, zrcadlení); styl „podlaží nad: jen od zlomu výš“.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawView } from '../view/draw-view.ts';
import { styleOfView } from '../view/effective.ts';
import { allStairs } from './geometry.ts';
import { flipPlanMark } from './plan-mark.ts';
import { stairMarkHandles } from './plan-mark-handles.ts';

const P = 'navrh-schodiste-ai-2 E11 / E12 (K5b)';

function scene() {
  const m = buildSample(findSample('schodiste-vykres')!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9000) });
  const run = (name: string, p: unknown) => ed.execute(name, p);
  const ok = (name: string, p: unknown) => {
    const r = run(name, p);
    if (!r.ok) throw new Error(r.error.message);
  };
  const id = allStairs(m)[0]!.id;
  // Popis se kreslí od střední podrobnosti.
  ok('view.setDetail', { viewId: viewOf(m, '1.NP').id, detail: 'medium' });
  return { ed, run, ok, id };
}

const viewOf = (m: Model, storey: string) => {
  const st = Object.values(m.storeys).find((s) => s.name === storey)!;
  return Object.values(m.views).find((v) => v.storeyId === st.id)!;
};
const prims = (m: Model, storey: string, id: string) =>
  drawView(m, viewOf(m, storey).id).primitives.filter((p) => p.source.elementId === id);
const role = (ps: readonly Primitive[], r: string) => ps.filter((p) => p.source.role === r);
const firstPoint = (p: Primitive | undefined): Vec2 =>
  p?.kind === 'line' ? (p.points[0] as Vec2) : p?.kind === 'text' ? p.at : { x: NaN, y: NaN };
const midX = (p: Primitive | undefined) =>
  p?.kind === 'line' ? p.points.reduce((s, q) => s + q.x, 0) / p.points.length : NaN;

describe(`${P}: ruční úprava značky`, () => {
  it(`${P} E11: zlom na stupni č. se posune po rameni, natočení změní směr čáry`, () => {
    const { ed, ok, id } = scene();
    const before = midX(role(prims(ed.model, '1.NP', id), 'čára řezu')[0]);
    ok('stair.setPlanMark', { stairId: id, breakStep: 3 });
    const at3 = midX(role(prims(ed.model, '1.NP', id), 'čára řezu')[0]);
    // Z1 posunuté o 1200: stupně po 275 od nástupu x = 1200; stupeň 3 v polovině = 1200 + 2,5 · b.
    expect(at3).toBeLessThan(before);
    expect(at3).toBeCloseTo(1200 + 2.5 * 275, -1);
    const h = stairMarkHandles(ed.model, ed.model.stairs[id]!, viewOf(ed.model, '1.NP'));
    expect(h?.brk?.step).toBe(3);
    ok('stair.setPlanMark', { stairId: id, breakAngle: 0 });
    const line = role(prims(ed.model, '1.NP', id), 'čára řezu')[0];
    const pts = line?.kind === 'line' ? line.points : [];
    // Kolmo k ramenu: konce čáry mají stejné x (zalomení je jen uprostřed).
    expect(Math.abs(pts[0]!.x - pts[pts.length - 1]!.x)).toBeLessThan(1);
  });

  it(`${P} E11: popis ramene posunutý vlevo a otočený; jde se schodištěm i při zrcadlení`, () => {
    const { ed, ok, id } = scene();
    const label = () => role(prims(ed.model, '1.NP', id), 'popis schodiště')[0];
    const a = firstPoint(label());
    ok('stair.setPlanMark', { stairId: id, label: { run: 0, across: 300, angle: 10 } });
    const b = firstPoint(label());
    // První rameno jde v +x – vlevo = +y.
    expect(b.y - a.y).toBeCloseTo(300, 0);
    expect(b.x - a.x).toBeCloseTo(0, 0);
    ok('stair.setFootprint', { stairId: id, move: { x: 100, y: 0 } });
    expect(firstPoint(label()).x - b.x).toBeCloseTo(100, 0);
    expect(flipPlanMark({ labels: { 0: { along: 5, across: 300, angle: 10 } } }).labels?.[0]).toEqual({
      along: 5,
      across: -300,
      angle: -10,
    });
  });

  it(`${P} E11 zámek: zamčenou úpravu nejde měnit ani vrátit; po odemčení „obnovit výchozí“`, () => {
    const { ed, run, ok, id } = scene();
    ok('stair.setPlanMark', { stairId: id, breakStep: 4, locked: true });
    const r1 = run('stair.setPlanMark', { stairId: id, breakStep: 5 });
    expect(!r1.ok && r1.error.code).toBe('lock-violation');
    // Odemknout a upravit jedním voláním nejde (kontrola K5b).
    const r0 = run('stair.setPlanMark', { stairId: id, breakStep: 5, locked: false });
    expect(!r0.ok && r0.error.code).toBe('lock-violation');
    const r2 = run('stair.resetPlanMark', { stairId: id });
    expect(!r2.ok && r2.error.code).toBe('lock-violation');
    ok('stair.setPlanMark', { stairId: id, locked: false });
    ok('stair.resetPlanMark', { stairId: id });
    expect(ed.model.stairs[id]!.planMark).toBeUndefined();
    // Vrácení jen popisů nenechá prázdnou úpravu; Zpět vrátí úpravu zpět.
    ok('stair.setPlanMark', { stairId: id, label: { run: 0, across: 100 } });
    ok('stair.resetPlanMark', { stairId: id, part: 'labels' });
    expect(ed.model.stairs[id]!.planMark).toBeUndefined();
    ed.undo();
    expect(ed.model.stairs[id]!.planMark?.labels?.['0']?.across).toBe(100);
    // Kopie schodiště nese úpravu značky s sebou.
    const r4 = run('selection.copy', { stairIds: [id], vector: { x: 0, y: 6000, z: 0 } });
    const copy = r4.ok ? (r4.created as string[]).find((x) => ed.model.stairs[x]) : undefined;
    expect(ed.model.stairs[copy!]!.planMark?.labels?.['0']?.across).toBe(100);
    const r3 = run('stair.setPlanMark', { stairId: id, breakStep: 999 });
    expect(!r3.ok && r3.error.code).toBe('invalid-params');
  });
});

describe(`${P}: podlaží nad`, () => {
  it(`${P} E12: „jen od zlomu výš“ kreslí v podlaží nad část nad zlomem se zlomem, výchozí celé`, () => {
    const { ed, ok, id } = scene();
    const whole = prims(ed.model, '2.NP', id);
    expect(role(whole, 'čára řezu')).toHaveLength(0);
    const styleId = styleOfView(ed.model.display, viewOf(ed.model, '2.NP')).id;
    ok('display.setItems', { styleId, items: { 'stair.upper': { options: { extent: 'fromBreak' } } } });
    const part = prims(ed.model, '2.NP', id);
    expect(role(part, 'čára řezu').length).toBeGreaterThan(0);
    expect(part.length).toBeLessThan(whole.length);
    // Část nad zlomem plně (žádná čára „nad řezem“).
    const lines = part.filter((p) => p.kind === 'line');
    expect(lines.every((p) => p.kind === 'line' && p.stroke.lineType === lines[0]!.stroke.lineType)).toBe(
      true,
    );
  });

  it(`${P} E12 (fronta K5b-4): zlom v podlaží nad je na stejném stupni i při jiné rovině řezu pohledů`, () => {
    const { ed, ok, id } = scene();
    const styleId = styleOfView(ed.model.display, viewOf(ed.model, '2.NP')).id;
    ok('display.setItems', { styleId, items: { 'stair.upper': { options: { extent: 'fromBreak' } } } });
    ok('view.setCutPlane', { viewId: viewOf(ed.model, '1.NP').id, height: 1500 });
    const at = (storey: string) => midX(role(prims(ed.model, storey, id), 'čára řezu')[0]);
    expect(at('2.NP')).toBeCloseTo(at('1.NP'), 0);
  });
});
