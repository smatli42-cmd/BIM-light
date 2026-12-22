// Úprava členění v náhledu bez prohlížeče: převod obrázku na mm z obou stran, tah a rozdělení přes službu interakce,
// velikosti dílů stejné v kótě, v poli i v příkazu.
import { describe, expect, it } from 'vitest';
import { panel, split, windowElevation, type GridPath, type WindowType } from '@bim-light/core';
import { elevation } from '../../../window-picture/elev.ts';
import { picParts } from '../../../window-picture/parts.ts';
import { sampleType } from '../../../window-picture/tiles.ts';
import { cellFields, cellOf } from './cell-field.ts';
import { GridController, type Mouse } from './controller.ts';
import { stageMap } from './stage-map.ts';
import { panelPath, splitAcross, type GridDraft, type GridTool } from './state.ts';

const M = 'maketa-editor-typu / 5.5';
const SIZE = { w: 600, h: 500 };
const two = (): WindowType =>
  sampleType('okno-1k', {
    width: 1500,
    height: 1500,
    grid: split('cols', [panel('turn', 'left'), panel('turn', 'right')]),
  });

function stage(t: WindowType, tool: GridTool, outside = false) {
  const runs: [string, Record<string, unknown>][] = [];
  const said: string[] = [];
  const state = { tool, path: [0] as GridPath, draft: null as GridDraft | null };
  const g = {
    ...state,
    setTool: (x: GridTool) => void (state.tool = x),
    pick: (p: GridPath) => void (state.path = p),
    setDraft: (d: GridDraft | null) => void (state.draft = d),
  };
  const c = new GridController(
    () => ({
      t,
      g: { ...g, ...state },
      outside,
      run: (name, p) => (runs.push([name, p as Record<string, unknown>]), true),
      say: (text) => void said.push(text),
    }),
    () => undefined,
  );
  return { c, runs, said, state };
}
/** Myš v bodě typu; 1 mm = 0,2 px, přichycení 10 px = 50 mm. */
const mouse = (x: number, y: number, alt = false): Mouse => ({
  at: { x, y },
  px: { x: x * 0.2, y: -y * 0.2 },
  k: 0.2,
  alt,
});

describe(`${M}: členění přímo v náhledu`, () => {
  it(`${M}: bod obrázku se převede na mm typu a zpět zevnitř i zvenku (zrcadlově)`, () => {
    for (const outside of [false, true]) {
      const m = stageMap(two(), SIZE, outside);
      const back = m.from(m.to(300, 1200));
      expect([Math.round(back.x), Math.round(back.y)]).toEqual([300, 1200]);
    }
    const [inside, out] = [false, true].map((o) => stageMap(two(), SIZE, o).to(300, 0)[0]);
    expect(inside).toBeLessThan(SIZE.w / 2);
    expect(out).toBeGreaterThan(inside ?? 0);
  });

  it(`${M}: tah sloupku se přichytí na osu, Alt přichycení vypne, puštění zapíše jeden příkaz`, () => {
    const t = { ...two(), grid: split('cols', [panel('turn'), panel('turn')], [400, null]) };
    const ref = { split: picParts(t).splits[0]!, index: 0 };
    const at = ref.split.rect.x0 + 400;
    const { c, runs, state } = stage(t, 'select');
    c.grab(ref, mouse(at, 700));
    c.move(mouse(730, 700));
    expect(c.view().snap?.label).toMatch(/^osa otvoru/);
    expect(state.draft?.sizes).toEqual([750 - ref.split.rect.x0, null]);
    c.move(mouse(730, 700, true));
    expect(c.view().snap?.label).toBeNull();
    expect(runs).toEqual([]);
    c.up();
    expect(runs).toEqual([['setSplit', { path: [], sizes: [730 - ref.split.rect.x0, null] }]]);
    expect(state.draft).toBeNull();
  });

  it('standard-rucni-kresleni 2.12 (RK6): C střídá cíle přichycení ve stejném bodě, Ctrl nic jiného nepustí', () => {
    // Nadsvětlík se sloupkem 30 mm od osy: v dosahu je osa i zákryt.
    const top = split('cols', [panel('fixed'), panel('fixed')], [730, null]);
    const t = { ...two(), grid: split('rows', [top, two().grid], [400, null]) };
    const s = picParts(t).splits.find((x) => x.path.join() === '1')!;
    const { c } = stage(t, 'select');
    c.grab({ split: s, index: 0 }, mouse(750, 500));
    c.move(mouse(900, 500));
    c.move(mouse(760, 500));
    const first = c.view().snap?.label;
    expect(c.key('c', false)).toBe(true);
    expect(c.view().snap?.label).not.toBe(first);
    expect(c.key('Delete', false)).toBe(true);
    expect(c.dragging).toBe(true);
    c.key('Escape', false);
    expect(c.dragging).toBe(false);
  });

  it(`${M}: číslo při nástroji Sloupek = díl vlevo od okraje otvoru; zvenku ten, který je vlevo vidět`, () => {
    const t = sampleType('okno-1k', { width: 1200, height: 1200, grid: panel('turn') });
    const q = picParts(t).panels[0]!;
    for (const [outside, want] of [
      [false, 500 - q.cell.x0],
      [true, 700 - q.cell.x0],
    ] as const) {
      const { c, runs } = stage(t, 'cols', outside);
      c.over(q, mouse(800, 600));
      for (const k of ['5', '0', '0']) c.key(k, false);
      c.key('Enter', false);
      expect(runs).toEqual([['splitPanel', { path: [], dir: 'cols', at: want, inRow: true }]]);
    }
  });

  it(`${M}: Esc vrátí nástroj Výběr, Delete zruší dělení vybraného pole, v poli panelu klávesy patří poli`, () => {
    const { c, runs, state } = stage(two(), 'rows');
    expect(c.key('Escape', true)).toBe(false);
    expect(c.key('Escape', false)).toBe(true);
    expect(state.tool).toBe('select');
    expect(c.key('Delete', true)).toBe(false);
    expect(c.key('Delete', false)).toBe(true);
    expect(runs).toEqual([['mergePanel', { path: [0], part: true }]]);
  });

  it(`${M}: kóta dílu, pole a příkaz mluví o stejné velikosti; zvenku má kóta klíč skutečného dílu`, () => {
    const t = { ...two(), grid: split('cols', [panel('turn'), panel('turn')], [400, null]) };
    const [a] = cellFields(t, []);
    expect(a?.shown).toBe(400 + picParts(t).splits[0]!.rect.x0);
    expect(a?.params(a.shown)).toEqual({ path: [], part: { index: 0, size: 400 } });
    expect(cellOf(t, 'cols cell-:1')?.index).toBe(1);
    expect(cellOf(t, 'cols')).toBeNull();
    const keys = (out: boolean) =>
      [...elevation(t, SIZE, out).matchAll(/data-d="cols (cell-:\d)".*?<text[^>]*>([^<]*)/g)].map((m) => [
        m[1],
        m[2]?.replace(/\s/g, ''),
      ]);
    expect(keys(false)[0]).toEqual(['cell-:0', String(a?.shown)]);
    expect(keys(true)[1]).toEqual(['cell-:0', String(a?.shown)]);
  });

  it(`${M}: psané číslo platí přesně – pod 150 mm projde, nevejde-li se, nic jiného se nezapíše`, () => {
    const t = two();
    const ref = { split: picParts(t).splits[0]!, index: 0 };
    const typed = (v: string, outside = false) => {
      const { c, runs } = stage(t, 'select', outside);
      c.grab(ref, mouse(750, 700));
      c.move(mouse(700, 700));
      for (const k of v) c.key(k, false);
      c.key('Enter', false);
      return runs;
    };
    const edge = ref.split.rect.x0;
    expect(typed('130')).toEqual([['setSplit', { path: [], sizes: [130 - edge, null] }]]);
    expect(typed('5000')).toEqual([['setSplit', { path: [], part: { index: 0, size: 5000 - edge } }]]);
    expect(typed('5000', true)).toEqual([['setSplit', { path: [], part: { index: 1, size: 5000 - edge } }]]);
    const q = picParts({ ...t, grid: panel('turn') }).panels[0]!;
    const { c, runs, said } = stage({ ...t, grid: panel('turn') }, 'cols');
    c.over(q, mouse(700, 700));
    for (const k of '5000') c.key(k, false);
    c.key('Enter', false);
    expect([runs, said.length]).toEqual([[], 1]);
  });

  it(`${M}: kóta dílu je táž míra, jakou má okno v půdorysu (jádro kreslí rám bez spáry)`, () => {
    for (const kind of ['okno-1k', 'dvere-1k', 'stresni-kyvne-78x118']) {
      const t = sampleType(kind, {
        width: 1500,
        grid: split('cols', [panel('turn'), panel('turn')], [400, null]),
      });
      const core = windowElevation(t).splits[0]!;
      expect(picParts(t).splits[0]!.bounds).toEqual(core.bounds);
      expect(cellFields(t, [])[0]!.shown).toBeCloseTo(core.rect.x0 + 400);
    }
  });

  it(`${M}: kóty dílů jsou od osy k ose i u dělení uvnitř jiného dílu – součet dá šířku okna`, () => {
    const inner = split('cols', [panel('turn'), panel('turn')]);
    const t = { ...two(), grid: split('cols', [panel('fixed'), split('rows', [panel('fixed'), inner])]) };
    const sum = (path: GridPath) => cellFields(t, path).reduce((a, f) => a + f.shown, 0);
    expect(sum([])).toBeCloseTo(1500);
    expect(sum([1, 1])).toBeCloseTo(cellFields(t, [])[1]!.shown);
  });

  it(`${M}: ke každému poli vnořeného dělení se najde dělení v druhém směru (šířka i výška číslem)`, () => {
    const inner = split('cols', [panel('turn'), split('cols', [panel('turn'), panel('turn')])]);
    const grid = split('rows', [panel('tilt'), inner]);
    expect(splitAcross(grid, [1, 0])).toEqual([]);
    expect(splitAcross(grid, [1, 1, 0])).toEqual([]);
    expect(splitAcross(grid, [0])).toBeNull();
    expect(splitAcross(inner, [1, 0])).toBeNull();
    expect(splitAcross(split('cols', [grid, panel('fixed')]), [0, 0])).toEqual([]);
    expect(splitAcross(panel('turn'), [])).toBeNull();
  });

  it(`${M}: vybrané pole zůstane platné i po zrušení nebo rozdělení (Zpět)`, () => {
    const g = split('rows', [panel('fixed'), split('cols', [panel('turn'), panel('turn')])]);
    expect(panelPath(g, [1, 1])).toEqual([1, 1]);
    expect(panelPath(g, [1])).toEqual([1, 0]);
    expect(panelPath(g, [0, 1])).toEqual([0]);
    expect(panelPath(panel('turn'), [1, 1])).toEqual([]);
  });
});
