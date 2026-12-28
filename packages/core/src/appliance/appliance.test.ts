// Spotřebič jako předmět (STAV-nabytek-spotrebice S1, akceptační list 1–7).
import { describe, expect, it } from 'vitest';
import { allFurnitureFacts } from '../furniture/facts.ts';
import { typeIfcClass } from '../item/functions.ts';
import { itemSolids } from '../item/solids.ts';
import { APPLIANCE_TEMPLATES } from '../commands/appliance/appliance.ts';
import { itemPlanShapes } from '../item/symbol.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { APPLIANCES_SOURCE } from '../schedule/source-appliances.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';

const N = 'STAV-nabytek-spotrebice S1';
const at = (f: ReturnType<typeof fixture>, x: number, y = 0) => ({ storeyId: f.storeyId, point: { x, y } });
const DEF = { filter: { storeyIds: [], statuses: [], variants: 'main' } } as unknown as ScheduleDef;

describe(`${N}: spotřebič jako předmět`, () => {
  it(`${N} 1: item.place trouba – typ T1 druhu appliance, IfcElectricAppliance, nika, čelo, přípojka`, () => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'oven', ...at(f, 0) });
    const it = f.model.items[id!]!;
    const t = f.model.itemTypes[it.typeId]!;
    expect(typeIfcClass(t)).toBe('IfcElectricAppliance');
    expect(it.mark).toBeUndefined();
    expect(t).toMatchObject({ mark: 'T1', function: 'appliance', name: 'Trouba vestavná' });
    expect(t.appliance).toEqual({
      label: 'T',
      niche: { width: { min: 560, max: 568 }, height: { min: 585, max: 595 }, depth: 550 },
      front: 'own',
      maker: '',
      code: '',
      connections: ['230V'],
    });
    expect([it.params['width'], it.params['depth'], it.params['height']]).toEqual([595, 593, 595]);
  });

  it(`${N} 2: devět šablon spotřebičů – každá má 3D tělesa a půdorysnou značku`, () => {
    // Pračka a sušička (návrh zařizovacích předmětů, Z5) v knihovně kuchyně nejsou.
    const ids = APPLIANCE_TEMPLATES;
    expect(ids).toEqual([
      'oven',
      'microwave',
      'compactOven',
      'dishwasher',
      'fridge',
      'coffeeMachine',
      'warmingDrawer',
      'hob',
      'hood',
    ]);
    const f = fixture();
    // Varná deska bez plochy jen volně (J2, Rozhodl Code J2 2).
    const free = (t: string) => (t === 'hob' ? { mount: { kind: 'free' } } : {});
    ids.forEach((template, i) => f.run('item.place', { template, ...at(f, i * 1000), ...free(template) }));
    for (const it of Object.values(f.model.items)) {
      expect(itemSolids(f.model, it).length).toBeGreaterThan(0);
      expect(itemPlanShapes(f.model, it, 'medium').length).toBeGreaterThan(0);
    }
  });

  it(`${N} 3: půdorys – zkratka uprostřed, varná deska 4 kruhy, digestoř čárkovaně, zkratka jde přepsat`, () => {
    const f = fixture();
    const [oven] = f.run('item.place', { template: 'oven', ...at(f, 0) });
    const [hob] = f.run('item.place', { template: 'hob', ...at(f, 2000), mount: { kind: 'free' } });
    const [hood] = f.run('item.place', { template: 'hood', ...at(f, 4000) });
    const prims = (id: string) =>
      drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === id);
    const text = prims(oven!).find((p) => p.kind === 'text');
    expect(text).toMatchObject({ text: 'T', at: { x: 0, y: -296.5 } });
    const circles = itemPlanShapes(f.model, f.model.items[hob!]!, 'medium').filter(
      (s) => s.kind === 'line' && !s.closed,
    );
    expect(circles).toHaveLength(4);
    f.run('item.update', { itemId: hob, params: { zones: 3 } });
    expect(
      itemPlanShapes(f.model, f.model.items[hob!]!, 'medium').filter((s) => s.kind === 'line' && !s.closed),
    ).toHaveLength(3);
    // Digestoř je nad rovinou řezu: v Projektu čárkovaně volbou stylu (STAV-zakryvani-pudorys 3).
    f.run('view.setDetail', { viewId: f.viewId, detail: 'medium' });
    const hoodLines = prims(hood!).filter((p) => p.kind === 'line');
    expect(hoodLines).toHaveLength(2);
    expect(hoodLines.every((p) => p.kind === 'line' && p.stroke.lineType === 'dashed-fine')).toBe(true);
    expect(f.model.items[hood!]!.elevation).toBe(1500);
    f.run('appliance.setType', { typeId: f.model.items[oven!]!.typeId, label: 'TR' });
    expect(prims(oven!).find((p) => p.kind === 'text')).toMatchObject({ text: 'TR' });
  });

  it(`${N} 4: appliance.setType – výrobce, kód, nika, čelo, přípojky; nika min > max odmítne česky`, () => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'oven', ...at(f, 0) });
    const typeId = f.model.items[id!]!.typeId;
    f.run('appliance.setType', {
      typeId,
      maker: 'Výrobce A',
      code: 'BO-600',
      niche: { width: { min: 560, max: 570 }, height: { min: 590, max: 600 }, depth: 560 },
      connections: ['400V'],
    });
    expect(f.model.itemTypes[typeId]!.appliance).toMatchObject({
      maker: 'Výrobce A',
      code: 'BO-600',
      niche: { width: { max: 570 } },
      connections: ['400V'],
      label: 'T',
    });
    const bad = f.editor.execute('appliance.setType', {
      typeId,
      niche: { width: { min: 600, max: 560 }, height: { min: 590, max: 600 }, depth: 560 },
    });
    expect(bad.ok === false && bad.error.message).toContain('šířka niky');
    const [chair] = f.run('item.place', { template: 'chair', ...at(f, 2000) });
    const notApp = f.editor.execute('appliance.setType', {
      typeId: f.model.items[chair!]!.typeId,
      code: 'x',
    });
    expect(notApp.ok).toBe(false);
  });

  it(`${N} 5: appliance.library – obecné typy všech devíti druhů, podruhé nic nezdvojí`, () => {
    const f = fixture();
    expect(f.run('appliance.library', {})).toHaveLength(9);
    expect(f.run('appliance.library', {})).toHaveLength(0);
    const marks = Object.values(f.model.itemTypes).map((t) => t.mark);
    expect(marks).toEqual(['T1', 'MV1', 'KT1', 'MY1', 'LED1', 'KV1', 'ZO1', 'VD1', 'DG1']);
  });

  it(`${N} 6: výkaz Spotřebiče – druh, typ, výrobce, nika, přípojky; ve výpisu nábytku nejsou`, () => {
    const f = fixture();
    f.run('item.place', { template: 'dishwasher', ...at(f, 0) });
    f.run('item.place', { template: 'chair', ...at(f, 2000) });
    const rows = APPLIANCES_SOURCE.rows(f.model, DEF);
    expect(rows).toEqual([
      expect.objectContaining({
        mark: 'MY1',
        kind: 'Myčka vestavná 60',
        size: '598 × 550 × 815',
        niche: '600–604 × 815–875 × 550',
        front: 'integrované',
        connections: '230 V, voda, odpad',
        cabinet: '',
      }),
    ]);
    expect(allFurnitureFacts(f.model).map((x) => x.mark)).toEqual(['N01']);
  });

  it(`${N} 7: dotaz appliance.list – druh, typ, rozměr, nika, bez hlášky niky u volného kusu`, () => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'fridge', ...at(f, 0) });
    const r = f.editor.query('appliance.list', {});
    expect(r.ok && r.data).toEqual([
      expect.objectContaining({
        id,
        template: 'fridge',
        mark: 'LED1',
        width: 556,
        nicheMessage: null,
        mount: { kind: 'free' },
      }),
    ]);
  });
});
