// Skrytí, izolace a výběr v pohledu znají všechny druhy prvků přes registr (revize 34-2): dřív jen stěny,
// desky, střechy, trámy, místnosti a otvory – schodiště, zábradlí, elektro a 2D kresbu skrýt nešlo.
import { describe, expect, it } from 'vitest';
import { electroTypeId } from '../electro/library.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { draftsAt } from '../drafting/pick.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView, isSelectable } from './draw-view.ts';

/** Id prvků a kót, které mají v kresbě půdorysu aspoň jedno primitivum. */
const drawn = (f: Fixture) =>
  new Set(
    drawView(f.model, f.viewId)
      .primitives.map((p) => p.source.elementId ?? p.source.dimensionId)
      .filter((x): x is string => !!x),
  );
const view = (f: Fixture) => f.model.views[f.viewId]!;

function scene() {
  const f = fixture();
  const storeyId = f.storeyId;
  // Elektro prvky kreslí jen styl Elektro (ostatní druhy kreslí také).
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Elektro') });
  const wall = f.line(vec(0, 0), vec(9000, 0));
  f.line(vec(0, 0), vec(0, 6000));
  const [stair] = f.run('stair.createPreset', {
    storeyId,
    shape: 'straight',
    origin: vec(1200, 1500),
    width: 1000,
  });
  const free = { kind: 'free', points: [vec(6000, 3000), vec(8000, 3000)] };
  const [railing] = f.run('railing.create', { storeyId, segments: [free] });
  const [electro] = f.run('electro.create', {
    typeId: electroTypeId('lamp'),
    storeyId,
    point: vec(4500, 3000),
  });
  const [draft] = f.run('draft.create', {
    storeyId,
    shape: { kind: 'line', a: vec(500, 5000), b: vec(2500, 5000) },
  });
  const [dim] = f.run('dimension.create', {
    kind: 'length',
    ref: { wallId: wall, face: 'ref' },
    viewId: f.viewId,
  });
  const [level] = f.run('planLevelDim.create', { storeyId, point: vec(7000, 5000) });
  const [tag] = f.run('wallTag.create', { wallIds: [wall], viewId: f.viewId });
  const [section] = f.run('section.create', { start: vec(-1000, 2000), end: vec(10000, 2000) });
  const ids = {
    stair: stair as Id,
    railing: railing as Id,
    electro: electro as Id,
    draft: draft as Id,
    dim: dim as Id,
    level: level as Id,
    tag: tag as Id,
    section: section as Id,
  };
  return { f, wall, ...ids, all: Object.values(ids) };
}

describe('revize 34-2: skrytí a výběr v pohledu pro všechny druhy prvků', () => {
  it('revize 34-2: view.hideElements skryje schodiště, zábradlí, elektro prvek a 2D kresbu – kresba je vynechá', () => {
    const s = scene();
    const { f } = s;
    const kinds = [s.stair, s.railing, s.electro, s.draft];
    for (const id of kinds) expect(drawn(f).has(id), id).toBe(true);
    f.run('view.hideElements', { viewId: f.viewId, elementIds: kinds });
    const after = drawn(f);
    for (const id of kinds) expect(after.has(id), id).toBe(false);
    expect(after.has(s.wall)).toBe(true);
    const q = f.editor.query('view.hidden', { viewId: f.viewId });
    expect(q.ok && (q.data as { elements: unknown[] }).elements).toEqual([
      { id: s.stair, kind: 'stair', category: 'stair' },
      { id: s.railing, kind: 'railing', category: 'railing' },
      { id: s.electro, kind: 'electro', category: 'electrical' },
      { id: s.draft, kind: 'draft', category: 'drawing-2d' },
    ]);
    // Skrytá 2D kresba nejde ani vybrat klikem.
    const owner = { kind: 'storey' as const, storeyId: f.storeyId };
    expect(draftsAt(f.model, view(f), owner, vec(1500, 5000), 50)).toEqual([]);
    f.run('view.unhideElements', { viewId: f.viewId });
    for (const id of kinds) expect(drawn(f).has(id), id).toBe(true);
  });

  it('revize 34-2: skrýt jde i kótu, výškovou kótu půdorysu, značku stěny a značku řezu', () => {
    const s = scene();
    const { f } = s;
    const kinds = [s.dim, s.level, s.tag, s.section];
    for (const id of kinds) expect(drawn(f).has(id), id).toBe(true);
    f.run('view.hideElements', { viewId: f.viewId, elementIds: kinds });
    for (const [k, id] of Object.entries({ dim: s.dim, level: s.level, tag: s.tag, section: s.section }))
      expect(drawn(f).has(id), k).toBe(false);
  });

  it('revize 34-2: dočasné skrytí platí pro všechny druhy; izolace stěny skryje prvky, anotace nechá', () => {
    const s = scene();
    const { f } = s;
    f.run('view.hideTemporary', { viewId: f.viewId, elementIds: s.all });
    for (const id of s.all) expect(drawn(f).has(id), id).toBe(false);
    f.run('view.resetTemporary', { viewId: f.viewId });
    f.run('view.isolateTemporary', { viewId: f.viewId, elementIds: [s.wall] });
    const iso = drawn(f);
    // Prvky stavby mimo izolaci zmizí (jako Revit HI)…
    for (const id of [s.stair, s.railing, s.electro]) expect(iso.has(id), id).toBe(false);
    // …volné anotace zůstanou, značka izolované stěny také.
    for (const id of [s.wall, s.draft, s.dim, s.level, s.section, s.tag]) expect(iso.has(id), id).toBe(true);
    f.run('view.isolateTemporary', { viewId: f.viewId, elementIds: [s.stair] });
    expect(drawn(f).has(s.stair)).toBe(true);
    expect(drawn(f).has(s.wall)).toBe(false);
    expect(drawn(f).has(s.tag)).toBe(false);
  });

  it('revize 34-2: výběr v pohledu zná všechny druhy, které jdou vybrat; skrytý nebo zamčený prvek ne', () => {
    const s = scene();
    const { f } = s;
    const can = [s.wall, s.stair, s.railing, s.electro, s.draft, s.dim, s.level, s.section];
    for (const id of can) expect(isSelectable(f.model, view(f), id), id).toBe(true);
    // Značka stěny se ve výkresu nevybírá (tabulka základu 7), neznámé id také ne.
    expect(isSelectable(f.model, view(f), s.tag)).toBe(false);
    expect(isSelectable(f.model, view(f), 'neexistuje')).toBe(false);
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [s.stair, s.draft] });
    expect(isSelectable(f.model, view(f), s.stair)).toBe(false);
    expect(isSelectable(f.model, view(f), s.draft)).toBe(false);
    // Jiné podlaží: prvky 1.NP v jeho pohledu vybrat nejdou; značka řezu ano (řez jde celou budovou).
    const [, otherView] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const other = f.model.views[otherView!]!;
    expect(isSelectable(f.model, other, s.electro)).toBe(false);
    expect(isSelectable(f.model, other, s.section)).toBe(true);
  });

  it('revize 34-2: neznámé id a prvek bez vlastní kresby (skupina) dostanou srozumitelnou odpověď', () => {
    const s = scene();
    const { f } = s;
    const [group] = f.run('group.create', { memberIds: [s.wall] });
    const hide = (elementIds: Id[]) =>
      f.editor.execute('view.hideElements', { viewId: f.viewId, elementIds });
    const none = hide(['neexistuje']);
    expect(!none.ok && none.error.message).toMatch(/neexistuje/);
    const g = hide([group!]);
    expect(!g.ok && g.error.message).toMatch(/Skupina.*přes své členy|vlastní kresbu/);
    const temp = f.editor.execute('view.hideTemporary', { viewId: f.viewId, elementIds: [group!] });
    expect(temp.ok).toBe(false);
  });

  it('fronta K5-5: výškovou kótu, kótu i popis skladby jde v řezu skrýt a zase odkrýt', () => {
    const s = scene();
    const { f } = s;
    const at = { sectionId: s.section, ref: { kind: 'storey', storeyId: f.storeyId }, at: 2000 };
    const [level] = f.run('levelDim.create', at);
    const shown = () =>
      drawSection(f.model, s.section).primitives.some(
        (p) => (p.source.dimensionId ?? p.source.elementId) === level,
      );
    expect(shown()).toBe(true);
    f.run('view.hideTemporary', { viewId: s.section, elementIds: [level!, s.wall] });
    expect(f.model.sections[s.section]?.temporary?.elementIds).toEqual([level, s.wall]);
    expect(shown()).toBe(false);
    f.run('view.resetTemporary', { viewId: s.section });
    f.run('view.hideElements', { viewId: s.section, elementIds: [level!] });
    expect(shown()).toBe(false);
    f.run('view.unhideElements', { viewId: s.section });
    expect(shown()).toBe(true);
    // Izolace stěny kótu nechá, stejně jako kóty v půdorysu.
    f.run('view.isolateTemporary', { viewId: s.section, elementIds: [s.wall] });
    expect(shown()).toBe(true);
  });
});
