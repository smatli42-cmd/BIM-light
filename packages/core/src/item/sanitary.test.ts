// Zařizovací předměty po J8 (návrh Značky 2D kap. 13, etapa Z3; akceptační list v STAV-znacky Z3).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { paperDrafts } from '../sheet/paper-drafts.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { FUNCTION_RULES } from './functions.ts';
import { symbolBlockOf } from './symbol-block.ts';
import { typeSymbol } from './symbol.ts';

const N = 'navrh-znacky-2d 13 Z3';

function scene() {
  const f = fixture();
  const place = (template: string, x: number) =>
    f.run('item.place', { template, storeyId: f.storeyId, point: vec(x, 0) })[0] as string;
  const ids = { wb: place('washbasin', 0), wc: place('wc', 1000), bath: place('bathtub', 2000) };
  const [sid] = f.run('section.create', {
    start: vec(-500, -1000),
    end: vec(4500, -1000),
    direction: 'left',
    kind: 'elevation',
  });
  return { f, ids, sid: sid as string };
}

/** Osa odpadu je ve výchozím stavu vypnutá – testy jejího tvaru ji zapnou ve stylech. */
function axesOn(f: ReturnType<typeof fixture>) {
  for (const styleId of Object.keys(f.model.display.styles))
    f.run('display.setItems', { styleId, items: { 'item.axis': { visible: true } } });
}

const axes = (m: Model, sid: string, id: string) =>
  drawSection(m, sid).primitives.filter((p) => p.source.elementId === id && p.source.role === 'osa odpadu');

describe(N, () => {
  it(`${N} 1: umyvadlo, WC a vana mají funkci zařizovací předmět → IfcSanitaryTerminal a výkaz Zařizovací předměty`, () => {
    const { f, ids } = scene();
    for (const id of Object.values(ids)) {
      const t = f.model.itemTypes[f.model.items[id]!.typeId]!;
      expect(t.function).toBe('fixture');
      expect(FUNCTION_RULES[t.function].ifc).toBe('IfcSanitaryTerminal');
    }
    const [sch] = f.run('schedule.create', { source: 'sanitary', name: 'Zařizovací předměty' });
    const rows = computeSchedule(f.model, f.model.schedules[sch as string]!).rows.filter(
      (r) => r.kind === 'item',
    );
    expect(rows.map((r) => r.cells['name']).sort()).toEqual(['Umyvadlo', 'Vana', 'WC kombi'].sort());
    expect(rows.find((r) => r.cells['name'] === 'Umyvadlo')!.cells['size']).toBe('600 × 450 × 850');
  });

  it(`${N} 2: osa odpadu se ve výchozím stavu nekreslí v pohledu, řezu ani půdorysu (pokyn uživatele 2026-12-22)`, () => {
    const { f, ids, sid } = scene();
    const [cut] = f.run('section.create', {
      ...{ start: vec(-500, -200), end: vec(4500, -200) },
      ...{ direction: 'left', kind: 'section' },
    });
    const all = [sid, cut as string].flatMap((id) => drawSection(f.model, id).primitives);
    const plan = drawView(f.model, f.viewId).primitives;
    expect([...all, ...plan].some((p) => p.source.role === 'osa odpadu')).toBe(false);
    // Údaj zůstává v předmětu.
    expect(f.model.items[ids.wb]!.params.drain).toBe(550);
  });

  it(`${N} 2: zapnutá osa odpadu je čerchovaně ve výšce parametru drain, přes šířku předmětu s přesahem`, () => {
    const { f, ids, sid } = scene();
    axesOn(f);
    const [a] = axes(f.model, sid, ids.wb);
    expect(a?.kind).toBe('line');
    if (a?.kind !== 'line') return;
    expect(a.stroke.lineType).toBe('dash-dot');
    expect(a.points.map((p) => Math.round(p.y))).toEqual([550, 550]);
    expect(Math.round(a.points[1]!.x - a.points[0]!.x)).toBe(600 + 200);
    f.run('item.update', { itemId: ids.wb, params: { drain: 500 } });
    const [b] = axes(f.model, sid, ids.wb);
    expect(b?.kind === 'line' && Math.round(b.points[0]!.y)).toBe(500);
    expect(axes(f.model, sid, ids.wc)).toHaveLength(1);
    expect(axes(f.model, sid, ids.bath)).toHaveLength(1);
  });

  it(`${N} 2: osa odpadu předmětu schovaného za zdí se v pohledu nekreslí (fasáda domu, T5)`, () => {
    const { f, ids, sid } = scene();
    axesOn(f);
    expect(axes(f.model, sid, ids.wb)).toHaveLength(1);
    f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.wallTypes)[0],
      path: { kind: 'line', start: vec(-300, -700), end: vec(700, -700) },
    });
    expect(axes(f.model, sid, ids.wb)).toHaveLength(0);
    expect(axes(f.model, sid, ids.bath)).toHaveLength(1);
  });

  it(`${N} 2: osa odpadu nejde za konec čáry řezu dál než o přesah (T5)`, () => {
    const { f, ids } = scene();
    axesOn(f);
    const [sid] = f.run('section.create', {
      ...{ start: vec(-500, -1000), end: vec(2500, -1000) },
      ...{ direction: 'left', kind: 'elevation' },
    });
    // Vana leží v ose x od 1150 do 2850, čára končí v 2500 (u = 3000).
    const [a] = axes(f.model, sid as string, ids.bath);
    expect(a?.kind === 'line' && Math.max(...a.points.map((p) => p.x))).toBe(3100);
  });

  it(`${N} 2: osa odpadu nad horní hranou umyvadla nebo nad nádržkou WC je odmítnutá (kontrola rozdílu)`, () => {
    const { f, ids } = scene();
    const up = (itemId: string, drain: number) =>
      f.editor.execute('item.update', { itemId, params: { drain } });
    expect(up(ids.wb, 900).ok).toBe(false);
    const wc = { itemId: ids.wc, params: { drain: 550, height: 500 } };
    expect(f.editor.execute('item.update', wc).ok).toBe(false);
  });

  it(`${N} 2: i zapnutá osa je jen v řezu / pohledu – půdorys ji nekreslí; nábytek osu nemá`, () => {
    const { f, ids } = scene();
    axesOn(f);
    const plan = drawView(f.model, f.viewId).primitives;
    expect(plan.some((p) => p.source.role === 'osa odpadu')).toBe(false);
    const [chair] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: vec(3500, 0) });
    const [sid] = f.run('section.create', {
      start: vec(-500, -1000),
      end: vec(4500, -1000),
      direction: 'left',
      kind: 'elevation',
    });
    expect(axes(f.model, sid as string, chair as string)).toHaveLength(0);
    expect(ids.wb).toBeTruthy();
  });

  it(`${N} 3: hrubá, střední a jemná značka umyvadla se liší (hrubá jen obrys)`, () => {
    const { f, ids } = scene();
    const t = f.model.itemTypes[f.model.items[ids.wb]!.typeId]!;
    const n = (d: 'coarse' | 'medium' | 'fine') => typeSymbol(t, d, f.model).shapes.length;
    expect(n('coarse')).toBeLessThan(n('medium'));
    expect(n('medium')).toBeLessThanOrEqual(n('fine'));
  });

  it(`${N} 4: značka typu v Editoru 2D – editSymbol připraví blok s kresbou a podkladem, applySymbol ji uloží`, () => {
    const { f, ids } = scene();
    const typeId = f.model.items[ids.wb]!.typeId;
    const [blockId] = f.run('itemType.editSymbol', { typeId, detail: 'medium' });
    const blk = f.model.blocks[blockId as string]!;
    expect(blk.purpose).toBe('itemSymbol');
    expect(symbolBlockOf(f.model, { typeId, detail: 'medium' })?.id).toBe(blockId);
    const drafts = paperDrafts(f.model, 'block', blockId as string);
    expect(drafts.some((d) => d.role === 'aux')).toBe(true);
    f.run('draft.create', {
      blockId,
      shape: { kind: 'line', a: vec(0, 0), b: vec(600, 450) },
      role: 'inner',
    });
    f.run('itemType.applySymbol', { typeId, detail: 'medium' });
    const own = f.model.itemTypes[typeId]!.planSymbols?.medium;
    expect(own?.shapes.length).toBe(drafts.filter((d) => d.role !== 'aux').length + 1);
    // Znovu otevřená značka použije týž blok (nepřibude druhý).
    expect(f.run('itemType.editSymbol', { typeId, detail: 'medium' })).toHaveLength(0);
    f.run('itemType.resetSymbol', { typeId, detail: 'medium' });
    expect(f.model.itemTypes[typeId]!.planSymbols).toBeUndefined();
  });
});
