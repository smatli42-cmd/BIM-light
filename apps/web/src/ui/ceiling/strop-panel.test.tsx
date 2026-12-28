// Panel podhledu P5 podle makety (návrh podhledů kap. 5): karty Přidat a Nastavit, předlohy i vlastní uložená, velký
// řez hranou s kótami. Co dnešní panel umí, umí i karty (tabulka staré → nové ve STAV-podhledy).
import { buildSample, ceilingSummary, findSample, sequentialIds, solvedCeilings } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openEdge, rowPick } from '../../session/ceiling-edge.ts';
import { choosePreset, ownPresets, presetParams } from '../../session/ceiling-presets.ts';
import { showCeiling } from '../../session/ceiling-state.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { CeilingPanel, ceilingPanel } = await import('./CeilingPanel.tsx');
const P = 'navrh-podhledy P5';

/** Úložiště v paměti (v Node localStorage není). */
beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
});

function open(sample: string, select = true) {
  const s = new Session(buildSample(must(findSample(sample)), sequentialIds()));
  if (select) showCeiling(s, must(solvedCeilings(s.model)[0]).ceiling.id);
  else s.setTool('ceiling');
  const root = new El('div');
  const show = () => {
    const shown = ceilingPanel(s);
    act(() => render(shown && <CeilingPanel s={s} shown={shown} />, root as never));
  };
  const read = (n: El): string => n.data + n.childNodes.map(read).join('');
  const one = () => must(solvedCeilings(s.model)[0]);
  show();
  return {
    ...{ s, one, show, sum: () => ceilingSummary(s.model, one()) },
    ids: () => ids(root),
    text: (id: string) => read(byId(root, id)),
    pressed: (id: string) => byId(root, id).attributes.find((a) => a.name === 'aria-pressed')?.value,
    viewBox: (id: string) =>
      byId(root, id).childNodes[0]?.attributes.find((a) => a.name === 'viewBox')?.value,
    click: (id: string) => (act(() => fire(byId(root, id), 'click')), show()),
  };
}

const LEVEL_TILES = ['band', 'drop', 'island', 'raise', 'outline'].map((k) => `ceiling-add-${k}`);

describe(`${P}: karty Přidat a Nastavit`, () => {
  it(`${P}: vybraný podhled začíná na Nastavit se vším, co dnešní panel měl; dlaždice jsou na Přidat`, () => {
    const p = open('podhledy-hrany');
    expect([p.pressed('ceiling-tab-set'), p.pressed('ceiling-tab-add')]).toEqual(['true', 'false']);
    for (const id of ['ceiling-level-base', 'ceiling-edge', 'ceiling-wall-edge', 'ceiling-type-PO1'])
      expect(p.ids()).toContain(id);
    for (const id of ['ceiling-bound', 'ceiling-room-clear', 'ceiling-area', 'ceiling-save-preset'])
      expect(p.ids()).toContain(id);
    expect(p.ids()).not.toContain('ceiling-add-band');
    p.click('ceiling-tab-add');
    expect(p.ids()).toEqual(
      expect.arrayContaining([...LEVEL_TILES, 'ceiling-kind-led', 'ceiling-kind-curtain']),
    );
    expect(p.ids()).not.toContain('ceiling-level-base');
  });

  it(`${P}: otevřená úroveň má na Přidat hranu dokola a další úroveň, křížek vrátí celý podhled na Přidat`, () => {
    const p = open('podhledy-hrany');
    p.click(`ceiling-level-${must(p.one().ceiling.levels?.at(-1)).id}`);
    expect(p.pressed('ceiling-tab-set')).toBe('true');
    expect(p.ids()).toContain('ceiling-level-radius');
    p.click('ceiling-tab-add');
    p.click('ceiling-kind-sloped');
    expect(p.sum().edges.some((e) => e.type.kind === 'sloped')).toBe(true);
    expect(p.ids()).toEqual(expect.arrayContaining(LEVEL_TILES));
    p.click('ceiling-level-close');
    expect([p.text('infobox-title'), p.pressed('ceiling-tab-add')]).toEqual(['Podhled', 'true']);
  });
});

describe(`${P}: předlohy`, () => {
  it(`${P}: pět předloh obrázkem, vybraná jde do příkazu`, () => {
    const p = open('podhledy', false);
    for (const k of ['flat', 'band', 'raise', 'drop', 'island'])
      expect(p.ids()).toContain(`ceiling-preset-${k}`);
    p.click('ceiling-preset-raise');
    expect([p.pressed('ceiling-preset-raise'), p.pressed('ceiling-preset-flat')]).toEqual(['true', 'false']);
    expect(presetParams(p.s)).toEqual({ preset: 'raise' });
  });

  it(`${P}: Uložit jako předlohu ji nabídne u nového podhledu, stejný název dostane číslo, smazat jde tamtéž`, () => {
    const p = open('podhledy-hrany');
    p.click('ceiling-save-preset');
    p.click('ceiling-save-preset');
    expect(ownPresets().map((x) => x.name)).toEqual(['Obývací pokoj s kuchyní', 'Obývací pokoj s kuchyní 2']);
    expect(p.s.toasts.at(-1)?.text).toContain('příště bude mezi obrázky u nového podhledu');
    const q = open('podhledy', false);
    q.click('ceiling-preset-own-Obývací pokoj s kuchyní');
    const roomId = must(Object.values(q.s.model.rooms).find((r) => r.number === '1.02')).id;
    expect(q.s.run('ceiling.create', { roomId, clearHeight: 2650, ...presetParams(q.s) }).ok).toBe(true);
    expect(q.sum().levels.map((l) => l.clearHeight)).toEqual(p.sum().levels.map((l) => l.clearHeight));
    expect(q.sum().ledLength).toBeCloseTo(p.sum().ledLength, 0);
    q.s.setTool('ceiling');
    q.show();
    q.click('ceiling-preset-delete');
    expect(ownPresets()).toHaveLength(1);
    expect(q.pressed('ceiling-preset-flat')).toBe('true');
  });

  it('pokyn uživatele 2026-12-28 / předlohy v projektu i prohlížeči: Přidat předlohy nechá u shody názvu obě a podruhé nic nezdvojí', () => {
    const recipe = (lower: number) => ({ name: 'Obývák', lower, levels: [], edges: [] });
    localStorage.setItem('bim-light.ceiling-presets', JSON.stringify({ v: 1, data: [recipe(50)] }));
    const p = open('podhledy', false);
    p.s.run('ceilingPreset.save', { recipe: recipe(0) });
    const inProject = () => Object.values(p.s.model.ceilingPresets).map((x) => [x.name, x.lower]);
    p.show();
    p.click('ceiling-presets-to-project');
    expect(inProject()).toEqual([
      ['Obývák', 0],
      ['Obývák 2', 50],
    ]);
    expect(p.ids()).not.toContain('ceiling-presets-to-project');
    expect(ownPresets()).toHaveLength(1);
    p.s.run('ceilingPreset.save', { recipes: [recipe(50)] });
    expect(inProject()).toHaveLength(2);
  });

  it(`${P}: poškozená uložená předloha se přeskočí`, () => {
    localStorage.setItem('bim-light.ceiling-presets', JSON.stringify({ v: 1, data: [{ name: 'x' }, 5] }));
    const p = open('podhledy', false);
    expect(ownPresets()).toEqual([]);
    choosePreset(p.s, { own: 'x' });
    expect(presetParams(p.s)).toEqual({});
  });
});

describe(`${P}: velký řez hranou`, () => {
  it(`${P}: LED kaslík má kóty šířky, lemu, mezery a rozdílu výšek, záclonový kaslík šířku a hloubku`, () => {
    const p = open('podhledy-hrany');
    const { ceiling } = p.one();
    const led = must(p.sum().edges.find((e) => e.type.kind === 'led' && e.lower.name === 'Pás po obvodu'));
    openEdge(p.s, rowPick(ceiling, led));
    p.show();
    const { width = 0, height = 0 } = led.type;
    for (const v of [width, height, led.height - height, led.height])
      expect(p.text('ceiling-edge-section')).toContain(String(v));
    const wall = must(p.sum().wallEdges.find((e) => e.type.kind === 'curtain'));
    openEdge(p.s, { ceilingId: ceiling.id, kind: 'wall', wallId: wall.wallId, side: wall.side, all: false });
    p.show();
    expect(p.text('ceiling-edge-section')).toContain(String(wall.type.width));
    // Deska dotažená ke stěně čelo nemá, v řezu je její snížení pod stropem.
    const plain = must(p.sum().wallEdges.find((e) => e.type.kind === 'fixed'));
    openEdge(p.s, {
      ceilingId: ceiling.id,
      kind: 'wall',
      wallId: plain.wallId,
      side: plain.side,
      all: false,
    });
    p.show();
    const { structure } = p.one();
    const tops = p
      .sum()
      .levels.map((l) => String(-Math.round(structure - p.one().floor - l.clearHeight) - 62));
    expect(tops).toContain(p.viewBox('ceiling-edge-section')?.split(' ')[1]);
    // Široký kaslík obrázek roztáhne, takže se do něj vejde i s kótou.
    p.s.run('ceilingEdgeType.update', { edgeTypeId: wall.type.id, width: 450 });
    openEdge(p.s, { ceilingId: ceiling.id, kind: 'wall', wallId: wall.wallId, side: wall.side, all: false });
    p.show();
    expect(Number(p.viewBox('ceiling-edge-section')?.split(' ')[0])).toBeLessThan(-550);
  });
});

describe('náčrt ostrůvku 27. 12. 2026: panel', () => {
  const O = 'náčrt ostrůvku 27. 12. 2026';
  const six = ['width', 'depth', 'radius', 'body', 'gap', 'inset'].map((k) => `ceiling-island-${k}`);

  it(`${O}: předloha má pod obrázkem řez s mírami a šest polí, výšku a Kam neukazuje`, () => {
    const p = open('podhledy', false);
    expect(p.ids()).not.toContain('ceiling-island');
    p.click('ceiling-preset-ledIsland');
    expect(p.ids()).toEqual(expect.arrayContaining(['ceiling-island', 'island-section', ...six]));
    expect(p.ids()).not.toContain('ceiling-drop');
    for (const [key, text] of [
      ['width', '2\u00a0000'],
      ['depth', '2\u00a0000'],
      ['body', '100'],
      ['gap', '100'],
      ['inset', '100'],
      ['radius', 'R 0'],
    ])
      expect(p.text(`island-dim-${key}`)).toBe(text);
    p.click('ceiling-preset-flat');
    expect(p.ids()).toContain('ceiling-drop');
  });

  it(`${O}: míry hrany jsou pod obrázky Hrana dokola bez klikání na čáru, u ostrůvku s LED jeho šest polí`, () => {
    const p = open('podhledy-ostruvek');
    const [first, , third] = solvedCeilings(p.s.model);
    p.click(`ceiling-level-${must(first?.ceiling.levels?.[0]).id}`);
    expect(p.ids()).toEqual(expect.arrayContaining(['ceiling-edge-width', 'ceiling-edge-height']));
    expect(p.ids()).not.toContain('ceiling-island');
    showCeiling(p.s, must(third).ceiling.id);
    p.show();
    expect(p.ids()).toEqual(expect.arrayContaining(six));
    p.click('ceiling-level-base');
    expect(p.ids()).toEqual(expect.arrayContaining(six));
    expect(p.ids()).not.toContain('ceiling-edge-width');
  });
});
