// Zakrývání v půdorysu a díly z etapy 7 menu nábytku (výklop, LED pásek, nohy a podnož z AI, šikmé nohy stolu):
// zakrývají a jsou zakrývané jako ostatní dílce (STAV-zakryvani-pudorys 1).
import { beforeAll, describe, expect, it } from 'vitest';
import { drawCabinets } from '../cabinet/draw-view.ts';
import { cabinetSolids } from '../cabinet/solids.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { SLIDING_DOORS_SCENE } from '../samples/scenes-posuvne-dvere.ts';
import { FLAPS_LEGS_SCENE } from '../samples/scenes-vyklopy-nohy.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import { drawView } from '../view/draw-view.ts';
import { cabinetParts } from './piece-parts.ts';
import { coverRow } from './report.ts';
import { solidParts } from './solid-parts.ts';

const S = 'STAV-zakryvani-pudorys 1';
let m: Model;
let viewId: string;

beforeAll(async () => {
  await loadTestKernel();
  m = buildSample(FLAPS_LEGS_SCENE, sequentialIds());
  viewId = Object.keys(m.views)[0] ?? '';
});
const must = <T>(x: T | undefined): T => {
  if (x === undefined) throw new Error('Chybí očekávaná hodnota');
  return x;
};
const marked = (mark: string) => {
  const c = Object.values(m.cabinets).find((x) => x.mark === mark);
  if (!c) throw new Error(`Ukázka nemá ${mark}`);
  return c;
};
/** Role čar kusu v jemné podrobnosti. */
const roles = (x: Model, id: string) =>
  drawView(x, viewId)
    .primitives.filter((p) => p.source.elementId === id)
    .map((p) => p.source.role);

describe(`${S}: nové díly z etapy 7`, () => {
  it(`${S} / každé viditelné těleso skříně je díl pro zakrývání (LED, nohy, podnož, šikmé nohy)`, () => {
    for (const c of Object.values(m.cabinets)) {
      const seen = cabinetSolids(m, c).filter((x) => !x.inside);
      expect(seen.filter((x) => !solidParts([x], () => false).length).map((x) => x.key)).toEqual([]);
      expect(cabinetParts(m, c).covers.length).toBeGreaterThanOrEqual(seen.length);
    }
    const ids = (mark: string) => cabinetSolids(m, marked(mark)).map((x) => x.boardId);
    for (const mark of ['H1', 'K1', 'K2', 'L1'])
      expect(ids(mark).some((x) => x.startsWith('fit:'))).toBe(true);
    for (const mark of ['J1', 'J2']) expect(ids(mark).some((x) => x.startsWith('prof:'))).toBe(true);
  });

  it(`${S} / nohy pod vyšším kusem zmizí s kusem, značka otevírání výklopu zůstane`, () => {
    const editor = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5000) });
    const run = (name: string, params: object): Model => {
      const r = editor.execute(name, params);
      if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
      return editor.model;
    };
    run('view.setDetail', { viewId, detail: 'fine' });
    run('view.setCutPlane', { viewId, height: 3000 });
    const [k1, h1] = [marked('K1'), marked('H1')];
    expect(roles(editor.model, k1.id).some((r) => r.startsWith('vlastní díl fit:'))).toBe(true);
    // Rovina řezu nad vším: vysoká deska přes komodu i výklop.
    const x = run('item.place', {
      ...{ template: 'table', storeyId: k1.storeyId, point: { x: 1100, y: 4050 }, elevation: 2000 },
      params: { width: 2000, depth: 1000, chairs: 0 },
    });
    const view = x.views[viewId];
    expect(view && coverRow(x, view, k1.id)?.state).toBe('covered');
    expect(roles(x, k1.id).every((r) => r.startsWith('otevírání'))).toBe(true);
    expect(view && coverRow(x, view, h1.id)?.state).toBe('covered');
    expect(roles(x, h1.id).filter((r) => r.startsWith('otevírání'))).toHaveLength(1);
  });
});

describe('STAV-zakryvani-pudorys 14: posuvné dveře', () => {
  it('STAV-zakryvani-pudorys 14 / osy kolejí a šipky zůstanou beze změny i pod vyšším kusem, kolejnice se zakryje', () => {
    const editor = new Editor(buildSample(SLIDING_DOORS_SCENE, sequentialIds()), {
      registry: createCoreRegistry(),
      newId: sequentialIds(5000),
    });
    const run = (name: string, params: object) => {
      const r = editor.execute(name, params);
      if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    };
    const plan = must(Object.values(editor.model.views)[0]);
    const style = must(Object.values(editor.model.display.styles).find((s) => s.name === 'Nábytek'));
    run('view.setStyle', { viewId: plan.id, styleId: style.id });
    run('view.setCutPlane', { viewId: plan.id, height: 4500 });
    const of = (list: readonly Primitive[], role: RegExp) => list.filter((p) => role.test(p.source.role));
    // Nad kolejnicí každé skříně visí deska.
    const rails = of(drawCabinets(editor.model, must(editor.model.views[plan.id])), /^kolejnice 1/);
    for (const r of rails) {
      const pts = r.kind === 'line' ? r.points : [];
      const mid = (k: 'x' | 'y') => pts.reduce((sum, q) => sum + q[k], 0) / pts.length;
      run('item.place', {
        ...{ template: 'table', storeyId: plan.storeyId, elevation: 3000 },
        ...{ point: { x: mid('x'), y: mid('y') + 500 }, params: { width: 3600, depth: 1000, chairs: 0 } },
      });
    }
    const m2 = editor.model;
    const view = must(m2.views[plan.id]);
    const [own, seen] = [drawCabinets(m2, view), drawView(m2, view.id).primitives];
    expect(of(own, /^(kolej|posun) /).length).toBeGreaterThan(10);
    expect(of(seen, /^(kolej|posun) /)).toEqual(of(own, /^(kolej|posun) /));
    expect(of(own, /^kolejnice /).length).toBeGreaterThan(0);
    expect(of(seen, /^kolejnice /)).toEqual([]);
  });

  it('STAV-zakryvani-pudorys 14 / schovaná kolejnice horní skříně se nekreslí jako její ostatní schované dílce', () => {
    const x = buildSample(SLIDING_DOORS_SCENE, sequentialIds());
    const plan = must(Object.values(x.views)[0]);
    const style = must(Object.values(x.display.styles).find((s) => s.name === 'Nábytek'));
    const view = { ...plan, styleId: style.id };
    const model = { ...x, views: { ...x.views, [view.id]: view } };
    const high = (id: string) => (x.cabinets[id]?.elevation ?? 0) >= 1000;
    const rails = (list: readonly Primitive[]) =>
      list.filter((p) => p.source.role.startsWith('kolejnice ')).map((p) => p.source.elementId ?? '');
    const own = rails(drawCabinets(model, view));
    expect(own.some(high)).toBe(true);
    expect(rails(drawView(model, view.id).primitives)).toEqual(own.filter((id) => !high(id)));
  });
});
