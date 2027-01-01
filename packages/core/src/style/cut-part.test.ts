// Pravidlo grafiky jen pro řezanou část prvku a stejná výplň řezaných konstrukcí ve Studii (zadání 2026-12-31).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { drawSection } from '../section/draw.ts';
import { CUT_FILL_SCENE } from '../samples/scenes-vypln-rez.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { styleCreate } from '../commands/view/parts.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cutGraphics, resolveGraphics } from './graphics.ts';
import { elementFacts } from './conditions.ts';
import { CUT_FILL } from './presets/rules.ts';

const scene = () => {
  const m = buildSample(CUT_FILL_SCENE, sequentialIds());
  const view = Object.values(m.views)[0]!;
  const section = Object.values(m.sections).find((s) => s.name === 'Řez Studie')!;
  return { m, view, section };
};
const filled = (m: ReturnType<typeof scene>['m'], list: readonly Primitive[]) => {
  const out: Record<string, Set<string>> = {};
  for (const p of list)
    if (p.kind === 'fill' && p.source?.elementId) {
      const id = p.source.elementId;
      const category =
        m.elements[id]?.category ?? (m.footings[id] ? 'footing' : m.stairs[id] ? 'stair' : null);
      if (category) (out[category] ??= new Set()).add(p.color);
    }
  return out;
};

describe('zadání 2026-12-31 / výplň jen pro řezané části', () => {
  it('zadání 2026-12-31 / výplň řezu: ve Studii mají v řezu stejnou výplň stěny, desky, střecha, trámy, základy i schodiště', () => {
    const { m, section } = scene();
    const fills = filled(m, drawSection(m, section.id).primitives);
    for (const c of ['wall', 'slab', 'roof', 'beam', 'footing', 'stair'])
      expect([c, [...(fills[c] ?? [])]]).toEqual([c, [CUT_FILL]]);
  });

  it('zadání 2026-12-31 / výplň řezu: podlaha pod rovinou řezu v půdorysu zůstane bílá, stěna je šedá', () => {
    const { m, view } = scene();
    const fills = filled(m, drawView(m, view.id).primitives);
    expect(fills['slab']).toBeUndefined();
    expect([...(fills['wall'] ?? [])]).toEqual([CUT_FILL]);
  });

  it('zadání 2026-12-31 / výplň řezu: pravidlo bez podmínky part platí pro celý prvek jako dřív', () => {
    const { m, view } = scene();
    const rule = {
      id: 'r',
      name: 'Desky',
      conditions: [{ property: 'category', op: 'eq', value: 'slab' }],
    } as const;
    const display = {
      ...m.display,
      rules: { ...m.display.rules, r: { ...rule, effect: { fillColor: '#abcdef' } } },
    };
    const v = { ...view, local: { ...view.local, ruleIds: ['r'] } };
    const changed = { ...m, display, views: { ...m.views, [v.id]: v } };
    expect([...(filled(m, drawView(changed, v.id).primitives)['slab'] ?? [])]).toEqual(['#abcdef']);
  });

  it('zadání 2026-12-31 / výplň řezu: okno v řezu – pravidlo part=cut změní rám v řezu, part=view ho nechá', () => {
    const { m, section } = scene();
    const red = (value: string) => {
      const conditions = [{ property: 'part', op: 'eq', value }] as const;
      const r = { id: 'r', name: 'R', conditions, effect: { lineColor: '#ff0000' } };
      const s = {
        ...section,
        points: [
          { x: 2000, y: -1500 },
          { x: 2000, y: 7500 },
        ],
        local: { ruleIds: ['r'] },
      };
      const display = { ...m.display, rules: { ...m.display.rules, r } };
      const list = drawSection({ ...m, display, sections: { ...m.sections, [s.id]: s } }, s.id).primitives;
      const colors = list.flatMap((p) =>
        p.kind === 'line' && m.openings[p.source.elementId ?? ''] ? [p.stroke.color] : [],
      );
      return [...new Set(colors)];
    };
    expect(red('cut')).toEqual(['#ff0000']);
    expect(red('view')).not.toContain('#ff0000');
  });

  it('zadání 2026-12-31 / výplň řezu: nová Studie z předlohy ve starším projektu šedou dostane také', () => {
    const f = fixture();
    const { 'rule-cut-grey': _r, ...rules } = f.model.display.rules;
    const { 'combo-cut-grey': _c, ...overrideCombinations } = f.model.display.overrideCombinations;
    const old = { ...f.model, display: { ...f.model.display, rules, overrideCombinations } };
    const r = styleCreate.run(old, { name: 'Studie 2', preset: 'study' }, {
      newId: sequentialIds(),
    } as never);
    const style = Object.values(r.model.display.styles).find((s) => s.name === 'Studie 2')!;
    expect(r.model.display.overrideCombinations[style.overrideCombinationId]!.ruleIds).toEqual([
      'rule-cut-grey',
    ]);
    expect(r.model.display.rules['rule-cut-grey']!.effect.fillColor).toBe(CUT_FILL);
  });

  it('zadání 2026-12-31 / výplň řezu: grafika prvku a jeho řezané části se liší jen s takovým pravidlem a zná důvod', () => {
    const { m, view } = scene();
    const slab = Object.values(m.elements).find((e) => e.category === 'slab')!;
    const g = resolveGraphics(m.display, view, elementFacts(m, slab));
    expect(g.effect.fillColor).toBeNull();
    expect(cutGraphics(g).effect.fillColor).toBe(CUT_FILL);
    expect(g.cut().why.fillColor).toMatchObject({ level: 3, source: 'Řezané konstrukce šedě' });
    const projekt = Object.values(m.display.styles).find((s) => s.name === 'Projekt')!.id;
    const p = resolveGraphics(m.display, { ...view, styleId: projekt }, elementFacts(m, slab));
    expect(p.cut()).toBe(p);
  });
});
