// AI scénář – výkres schodiště, etapa K5 (navrh-schodiste-ai-2 tabulka etap K5, část 5.1): stair.drawing
// ukáže hrany, ruční kóta na hranu schodiště, stair.dimension okótuje schodiště (řady a výška podesty),
// stair.section založí řez nástupním ramenem s výškovými kótami a světlou výškou; styl vypne popis v řezu.
// K5b: ruční úprava zlomu a popisu (stair.setPlanMark se zámkem, stair.resetPlanMark), podlaží nad od zlomu,
// detaily nástupu a výstupu (stair.details), výpis schodišť přes schedule.create.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-schodiste-ai-2 K5';

interface Edge {
  edge: number;
  zone: number;
  role: string;
  length: number;
}
interface Drawing {
  edges: Edge[];
  dimensions: { id: string }[];
  levels: { id: string; where: string; rough: boolean }[];
  sections: { id: string; name: string }[];
}

function uWithCeiling() {
  const c = start();
  const [up] = c.ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const types = c.ai.call<{ id: string; name: string }[]>('slabType.list');
  c.ai.call('slab.create', {
    storeyId: up,
    typeId: must(types.find((t) => t.name === 'ŽB strop 250')).id,
    rect: { a: { x: -1000, y: -1000 }, b: { x: 6000, y: 4000 } },
    topOffset: 0,
  });
  const [id] = c.ai.call<string[]>('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'U-landing',
    origin: { x: 0, y: 0 },
    direction: 0,
    turn: 'left',
    width: 1000,
    gap: 100,
  });
  return { c, id: must(id) };
}

describe(`AI scénář: ${P} – kóty a řez schodiště`, () => {
  it(`${P}: hrany schodiště, ruční kóta šířky ramene, okótování a řez s výškami podesty`, () => {
    const { c, id } = uWithCeiling();
    const d0 = c.ai.call<Drawing>('stair.drawing', { stairId: id });
    const start0 = must(d0.edges.find((e) => e.zone === 0 && e.role.startsWith('nástupní')));
    expect(start0.length).toBeCloseTo(1000, 0);
    const left = must(d0.edges.find((e) => e.zone === 0 && e.role.startsWith('levý')));
    const right = must(d0.edges.find((e) => e.zone === 0 && e.role.startsWith('pravý')));
    const [manual] = c.ai.call<string[]>('dimension.create', {
      kind: 'linear',
      refs: [
        { outline: 'stair', ownerId: id, edge: left.edge },
        { outline: 'stair', ownerId: id, edge: right.edge },
      ],
      viewId: c.viewId,
    });
    const value = (dimId: string) =>
      must(c.ai.call<{ id: string; value: number }[]>('dimension.list').find((d) => d.id === dimId)).value;
    expect(value(must(manual))).toBeCloseTo(1000, 0);

    const made = c.ai.call<string[]>('stair.dimension', { stairId: id, viewId: c.viewId });
    expect(made.length).toBeGreaterThan(4);
    const [sectionId, ...notes] = c.ai.call<string[]>('stair.section', { stairId: id });
    expect(notes.length).toBeGreaterThan(0);
    const d1 = c.ai.call<Drawing>('stair.drawing', { stairId: id });
    expect(d1.dimensions.length).toBe(made.length - 1 + 1);
    expect(d1.sections.map((s) => s.id)).toEqual([sectionId]);
    expect(d1.levels.some((l) => l.where.startsWith('řez'))).toBe(true);
    const clear = c.ai.call<{ value: number | null }[]>('sectionDim.list', { sectionId });
    expect(clear.some((x) => (x.value ?? 0) > 2500)).toBe(true);

    // Popis ramen v řezu jde vypnout ve stylu (platí pro všechny řezy se stylem).
    const q = c.ai.call<{ styleId: string }>('style.stairSymbol', { viewId: c.viewId });
    c.ai.call('style.setStairSymbol', { styleId: q.styleId, sectionLabel: false });
    const sym = c.ai.call<{ symbol: { sectionLabel: boolean } }>('style.stairSymbol', { styleId: q.styleId });
    expect(sym.symbol.sectionLabel).toBe(false);
  });
  it(`${P}b: AI posune zlom na stupeň a popis ramene, zamkne, v podlaží nad jen od zlomu výš (E11, E12)`, () => {
    const { c, id } = uWithCeiling();
    c.ai.call('view.setDetail', { viewId: c.viewId, detail: 'medium' });
    type H = { handles: { labels: { run: number }[]; brk: { step: number | null } | null } };
    const h0 = c.ai.call<H>('stair.drawing', { stairId: id, viewId: c.viewId }).handles;
    expect(h0.labels.map((l) => l.run)).toEqual([0, 1]);
    c.ai.call('stair.setPlanMark', {
      stairId: id,
      breakStep: 4,
      label: { run: 1, across: -250 },
      locked: true,
    });
    const d = c.ai.call<H & { planMark: { breakStep: number; locked: boolean } }>('stair.drawing', {
      stairId: id,
      viewId: c.viewId,
    });
    expect(d.planMark).toMatchObject({ breakStep: 4, locked: true });
    expect(d.handles.brk?.step).toBe(4);
    expect(c.ai.raw('stair.resetPlanMark', { stairId: id }).ok).toBe(false);
    c.ai.call('stair.setPlanMark', { stairId: id, locked: false });
    c.ai.call('stair.resetPlanMark', { stairId: id, part: 'break' });
    expect(c.ai.call<{ planMark: object }>('stair.drawing', { stairId: id }).planMark).toMatchObject({
      labels: { 1: { along: 0, across: -250, angle: 0 } },
    });
    const q = c.ai.call<{ styleId: string }>('style.stairSymbol', { viewId: c.viewId });
    c.ai.call('style.setStairSymbol', { styleId: q.styleId, upper: 'fromBreak' });
    const sym = c.ai.call<{ symbol: { upper: string } }>('style.stairSymbol', { styleId: q.styleId });
    expect(sym.symbol.upper).toBe('fromBreak');
  });
  it(`${P}b: AI založí detaily nástupu a výstupu a výpis schodišť a dílů obecným výkazem`, () => {
    const { c, id } = uWithCeiling();
    const details = c.ai.call<string[]>('stair.details', { stairId: id });
    const names = c.ai
      .call<{ id: string; name: string }[]>('section.list')
      .filter((x) => details.includes(x.id));
    expect(names.map((x) => x.name.replace(/^.* – /, ''))).toEqual(['detail nástupu', 'detail výstupu']);
    const [sid] = c.ai.call<string[]>('schedule.create', { source: 'stairs', name: 'Výpis schodišť' });
    const t = c.ai.call<{ rows: { kind: string; cells: Record<string, unknown> }[] }>('schedule.table', {
      scheduleId: sid,
    });
    expect(t.rows.find((r) => r.kind === 'item')?.cells['flights']).toBe(2);
  });
});
