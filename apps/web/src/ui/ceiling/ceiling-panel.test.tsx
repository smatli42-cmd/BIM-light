// Panel podhledu podle makety (návrh podhledů 5, P1): výšky, skladba, rošt, vazba na místnost, smazání; každá
// změna je příkaz a jeden krok Zpět.
import { buildSample, findSample, sequentialIds, solvedCeilings } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { setCeilingDefaults, showCeiling } from '../../session/ceiling-state.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

// Úrovně jsou za přepínačem `podhledy`, tady je zapnutý; bez něj to hlídá e2e podhledy.spec.ts.
vi.mock('../../flags.ts', async (load) => ({
  ...(await load<typeof import('../../flags.ts')>()),
  flag: () => true,
}));

installDom();
const { CeilingPanel, ceilingPanel } = await import('./CeilingPanel.tsx');
const P = 'navrh-podhledy P1';

function open(select = true) {
  const s = new Session(buildSample(must(findSample('podhledy')), sequentialIds()));
  const roomId = must(Object.values(s.model.rooms).find((r) => r.number === '1.02')).id;
  if (select) {
    const r = s.run('ceiling.create', { roomId, clearHeight: 2650 });
    showCeiling(s, (r.ok && r.created[0]) || '');
  } else s.setTool('ceiling');
  const root = new El('div');
  const view = () => {
    const shown = ceilingPanel(s);
    return shown && <CeilingPanel s={s} shown={shown} />;
  };
  const show = () => (act(() => render(view(), root as never)), ids(root));
  const read = (n: El): string => n.data + n.childNodes.map(read).join('');
  show();
  return {
    s,
    show,
    ids: () => ids(root),
    text: (id: string) => read(byId(root, id)),
    click: (id: string) => (act(() => fire(byId(root, id), 'click')), show()),
    set(id: string, value: string) {
      const el = byId(root, id);
      el.value = value;
      act(() => fire(el, 'input'));
      act(() => fire(el, 'change'));
      act(() => fire(el, 'blur'));
      show();
    },
    value: (id: string) => byId(root, id).value,
    one: () => must(solvedCeilings(s.model)[0]),
  };
}

describe(`${P}: panel podhledu`, () => {
  it(`${P}: nový podhled – předloha Rovný, obě výšky spolu, Kam a sedm skladeb`, () => {
    const p = open(false);
    expect(ceilingPanel(p.s)).toBe('new');
    expect(p.ids()).toEqual(
      expect.arrayContaining(['ceiling-preset-flat', 'ceiling-place-room', 'ceiling-place-own']),
    );
    expect([1, 2, 3, 4, 5, 6, 7].every((n) => p.ids().includes(`ceiling-type-PO${n}`))).toBe(true);
    expect([p.value('ceiling-clear'), p.value('ceiling-drop')]).toEqual(['2650', '150']);
    p.set('ceiling-clear', '2500');
    expect(p.value('ceiling-drop')).toBe('300');
    expect(p.ids().some((i) => i.startsWith('ceiling-shape-'))).toBe(false);
    p.click('ceiling-place-own');
    expect(p.ids()).toContain('ceiling-shape-circle');
    setCeilingDefaults(p.s, { place: 'room' });
  });

  it(`${P}: hotový podhled – úroveň, místnost a výměry jako v maketě`, () => {
    const p = open();
    const t = p.text('ceiling-panel');
    for (const x of [
      '1.02 Obývací pokoj s kuchyní',
      '+2,650, SDK hladký, 36,00\u00a0m²',
      'žádné čelo tu není',
    ])
      expect(t).toContain(x);
    expect(p.text('ceiling-room-volume')).toContain('95,4');
    expect(p.text('ceiling-area')).toContain('36,00');
  });

  it(`${P}: stránka úrovně mění výšku a skladbu, smazání podhled odebere; každé je jeden krok Zpět`, () => {
    const p = open();
    p.click('ceiling-level-base');
    p.set('ceiling-drop', '200');
    expect(p.one().ceiling.height).toEqual({ from: 'slab', value: 200 });
    expect(p.value('ceiling-clear')).toBe('2600');
    p.click('ceiling-type-PO3');
    expect(p.one().type.mark).toBe('PO3');
    p.s.undo();
    p.show();
    expect(p.one().type.mark).toBe('PO1');
    p.click('ceiling-delete');
    expect(solvedCeilings(p.s.model)).toHaveLength(0);
    p.s.undo();
    expect(solvedCeilings(p.s.model)).toHaveLength(1);
  });

  it(`${P}: „Drží se obrysu“ Ne nechá podhled na místě s vlastním obrysem, Ano ho vrátí místnosti`, () => {
    const p = open();
    p.click('ceiling-bound');
    expect(p.one().ceiling.outline.kind).toBe('own');
    p.click('ceiling-bound');
    expect(p.one().ceiling.outline.kind).toBe('room');
  });

  it(`${P}: rošt mění typ podhledu`, () => {
    const p = open();
    p.set('ceiling-hanger', 'nonius');
    expect(p.one().type.grid.hanger).toBe('nonius');
    p.set('ceiling-spacing', '400');
    expect(p.one().type.grid.spacing).toBe(400);
  });

  it('navrh-podhledy P3: pás z dlaždice, seznam úrovní, hrany a výměra čel jako v maketě', () => {
    const p = open();
    expect(p.ids()).toEqual(
      expect.arrayContaining(['band', 'drop', 'island', 'raise', 'outline'].map((k) => `ceiling-add-${k}`)),
    );
    expect(p.ids()).not.toContain('ceiling-face-area');
    p.click('ceiling-add-band');
    // Nová úroveň se rovnou otevře: jen šířka, žádné odstupy.
    expect(p.text('infobox-title')).toBe('Pás po obvodu');
    expect(p.text('ceiling-level')).toBe('Úroveň podhledu, +2,500');
    expect(p.value('ceiling-level-width')).toBe('500');
    expect(p.ids()).not.toContain('ceiling-level-left');
    p.set('ceiling-level-width', '600');
    p.click('ceiling-level-close');
    // 36 − 6,0 × 3,8 = 13,2 m²; vnitřní obvod 19,6 m × 150 mm.
    const t = p.text('ceiling-panel');
    expect(t).toContain('+2,500, SDK hladký, 13,20\u00a0m²');
    expect(t).toContain('Pás po obvodu / Základní, 19,60 m');
    expect(p.text('ceiling-face-area')).toBe('2,94\u00a0m²');
    p.click('ceiling-add-band');
    expect(p.s.toasts.at(-1)?.text).toContain('Pás po obvodu už tu je');
  });

  it('navrh-podhledy P3: stránka ostrůvku – rozměry, odstupy od stěn číslem, osa, vlastní skladba a koš', () => {
    const p = open();
    const ceilingId = p.one().ceiling.id;
    const at = { center: { x: 1900, y: 2300 }, width: 1800, depth: 900 };
    p.s.run('ceiling.addLevel', { ceilingId, kind: 'island', ...at });
    const id = () => must(p.one().ceiling.levels?.[0]).id;
    p.show();
    p.click(`ceiling-level-${id()}`);
    const gaps = () => ['left', 'right', 'top', 'bottom'].map((k) => p.value(`ceiling-level-${k}`));
    expect(gaps()).toEqual(['1000', '4400', '2250', '1850']);
    // Bez stolu není ani tlačítko.
    expect(p.ids()).not.toContain('ceiling-level-table');
    p.set('ceiling-level-left', '0');
    expect(gaps().slice(0, 2)).toEqual(['0', '5400']);
    p.set('ceiling-level-width', '2000');
    expect(gaps().slice(0, 2)).toEqual(['0', '5200']);
    p.click('ceiling-level-axis');
    expect(gaps()).toEqual(['2600', '2600', '2050', '2050']);
    p.click('ceiling-type-PO3');
    expect([p.one().type.mark, must(p.one().levels[1]).type.mark]).toEqual(['PO1', 'PO3']);
    p.click('ceiling-delete');
    expect([p.one().ceiling.levels, p.text('infobox-title')]).toEqual([undefined, 'Podhled']);
  });
});
