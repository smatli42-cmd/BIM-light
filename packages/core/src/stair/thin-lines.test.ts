// Schodiště a zábradlí v půdorysu tenkými čarami (pokyn uživatele 2026-12-09): všechny čáry perem 1, pod
// i nad rovinou řezu; typ čáry nad řezem a zakrytých zůstává. Pero je v datech (významy čar projektu), jde
// přepsat stylem a vrací „proč“. Ostatní prvky nad řezem, řez ani pohledy se nemění.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';

const K = 'pokyn uživatele 2026-12-09';
const SCENES = ['schodiste-u', 'schodiste-ocelove', 'zabradli', 'dum'];
const DETAILS = ['coarse', 'medium', 'fine'] as const;

function scene(key: string) {
  const m = buildSample(findSample(key)!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9000) });
  const run = (name: string, p: unknown) => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return r.created;
  };
  return { ed, run };
}

const stairIds = (m: Model) => new Set([...Object.keys(m.stairs ?? {}), ...Object.keys(m.railings ?? {})]);
const strokesOf = (ps: readonly Primitive[], ids: ReadonlySet<string>) =>
  ps.flatMap((p) => (p.kind === 'line' && ids.has(p.source.elementId ?? '') ? [p.stroke] : []));
const planStrokes = (m: Model) =>
  Object.values(m.views).flatMap((v) => strokesOf(drawView(m, v.id).primitives, stairIds(m)));
const pensOf = (strokes: readonly { pen: number }[]) => new Set(strokes.map((s) => s.pen));

describe(`${K}: schodiště a zábradlí v půdorysu tenkými čarami`, () => {
  it.each(SCENES.flatMap((s) => DETAILS.map((d) => [s, d] as const)))(
    `${K}: %s, podrobnost %s – každá čára schodiště a zábradlí perem 1`,
    (key, detail) => {
      const { ed, run } = scene(key);
      for (const v of Object.values(ed.model.views)) {
        if (v.locked) run('view.setLock', { viewId: v.id, locked: false });
        run('view.setDetail', { viewId: v.id, detail });
      }
      const strokes = planStrokes(ed.model);
      expect(strokes.length).toBeGreaterThan(10);
      expect(pensOf(strokes)).toEqual(new Set([1]));
    },
  );

  it(`${K}: typ čáry nad řezem (čerchovaná se dvěma tečkami) a zakrytých (čárkovaná) zůstává`, () => {
    const u = scene('schodiste-u').ed.model;
    expect(new Set(planStrokes(u).map((s) => s.lineType))).toEqual(
      new Set(['solid', 'dash-double-dot-fine']),
    );
    const steel = scene('schodiste-ocelove').ed.model;
    expect(planStrokes(steel).map((s) => s.lineType)).toContain('dashed');
  });

  it(`${K}: ostatní prvky nad rovinou řezu zůstávají na peru 5 (význam „Nad rovinou řezu“)`, () => {
    const m = scene('cara-nad-rezem').ed.model;
    expect(m.display.lineMeanings.above).toEqual({ pen: 5, lineType: 'dash-double-dot-fine' });
    const ids = stairIds(m);
    const others = Object.values(m.views).flatMap((v) =>
      drawView(m, v.id).primitives.flatMap((p) =>
        p.kind === 'line' &&
        p.stroke.lineType === 'dash-double-dot-fine' &&
        !ids.has(p.source.elementId ?? '')
          ? [p.stroke.pen]
          : [],
      ),
    );
    expect(others).toContain(5);
  });

  it(`${K}, základ 11: styl pero přepíše a dotaz řekne proč`, () => {
    const { ed, run } = scene('schodiste-u');
    const view = Object.values(ed.model.views).find((v) => ed.model.storeys[v.storeyId]?.name === '1.NP')!;
    run('display.setLineMeanings', { styleId: view.styleId, meanings: { stairsAbove: { pen: 4 } } });
    expect(pensOf(strokesOf(drawView(ed.model, view.id).primitives, stairIds(ed.model)))).toEqual(
      new Set([1, 4]),
    );
    const stairId = Object.keys(ed.model.stairs)[0];
    const r = ed.query('element.graphics', { elementId: stairId, viewId: view.id });
    const items = (r.ok ? (r.data as { items: Record<string, unknown>[] }) : { items: [] }).items;
    const above = items.find((i) => i['key'] === 'stair.above');
    expect(above).toMatchObject({ pen: 4 });
    expect(JSON.stringify(above)).toContain('význam čáry Schodiště a zábradlí nad rovinou řezu');
  });

  describe('fronta R1209-1, základ 11: pero pohledu z vyššího patra platí i pro čáry schodiště', () => {
    const F = 'fronta R1209-1';
    const plan = (ed: Editor) =>
      Object.values(ed.model.views).find((v) => ed.model.storeys[v.storeyId]?.name === '1.NP')!;
    /** Pera schodiště bez madla (to je kategorie zábradlí). */
    const drawn = (m: Model, viewId: string) => {
      const ps = drawView(m, viewId).primitives;
      return pensOf(strokesOf(ps, new Set(Object.keys(m.stairs))));
    };
    /** Pohled s místní úpravou grafiky (jako ze staršího projektu – příkaz na ni není). */
    const withLocal = (m: Model, viewId: string, local: object): Model => {
      const v = m.views[viewId]!;
      return { ...m, views: { ...m.views, [viewId]: { ...v, local: { ...v.local, ...local } } } };
    };

    it(`${F}: pravidlo grafiky s perem pohledu změní všechny čáry schodiště a dotaz řekne proč`, () => {
      const { ed, run } = scene('schodiste-u');
      const [rule] = run('rule.create', {
        name: 'Schodiště tlustě',
        conditions: [{ property: 'category', op: 'eq', value: 'stair' }],
        effect: { projectionPen: 4 },
      });
      run('view.setRules', { viewId: plan(ed).id, ruleIds: [rule] });
      expect(drawn(ed.model, plan(ed).id)).toEqual(new Set([4]));
      const r = ed.query('element.graphics', {
        elementId: Object.keys(ed.model.stairs)[0],
        viewId: plan(ed).id,
      });
      const items = (r.ok ? (r.data as { items: Record<string, unknown>[] }) : { items: [] }).items;
      expect(JSON.stringify(items.find((i) => i['key'] === 'stair.above'))).toContain('Schodiště tlustě');
    });

    it(`${F}: místní úprava kategorie v pohledu také; na stejném patře (styl) vyhraje význam čáry`, () => {
      const { ed, run } = scene('schodiste-u');
      const v = plan(ed);
      const m = withLocal(ed.model, v.id, { categoryGraphics: { stair: { projectionPen: 4 } } });
      expect(drawn(m, v.id)).toEqual(new Set([4]));
      run('display.setLineMeanings', {
        styleId: v.styleId,
        meanings: { stairs: { pen: 2 }, stairsAbove: { pen: 2 } },
      });
      const d = ed.model.display;
      const style = d.styles[v.styleId]!;
      const categoryGraphics = { ...style.categoryGraphics, stair: { projectionPen: 4 } };
      const styles = { ...d.styles, [v.styleId]: { ...style, categoryGraphics } };
      expect(drawn({ ...ed.model, display: { ...d, styles } }, v.id)).toEqual(new Set([2]));
    });
  });

  it(`${K}: řez se nemění – obrys řezu schodiště zůstává tlustý, pohledové hrany perem pohledu`, () => {
    const { ed, run } = scene('schodiste-rovne');
    const [id] = run('section.create', { start: { x: -500, y: 900 }, end: { x: 7500, y: 900 } });
    const draw = () => drawSection(ed.model, id!).primitives;
    const before = draw();
    expect(pensOf(strokesOf(before, stairIds(ed.model)))).toEqual(new Set([3]));
    // Obrys řezu schodiště se skládá se stropní deskou (zuby = desítky bodů) a zůstává perem řezu.
    const teeth = before.filter(
      (p) => p.kind === 'line' && p.source.role === 'obrys' && p.points.length > 30,
    );
    expect(teeth.map((p) => p.kind === 'line' && p.stroke.pen)).toEqual([5]);
    const meanings = { stairs: { pen: 7 }, stairsAbove: { pen: 7 }, stairsHidden: { pen: 7 } };
    run('display.setLineMeanings', { meanings });
    expect(draw()).toEqual(before);
  });
});
