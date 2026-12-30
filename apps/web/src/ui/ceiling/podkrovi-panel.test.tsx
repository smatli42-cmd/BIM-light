// Podhled v podkroví v panelu (docs/STAV-podhledy.md, akceptační list P10): obrázky, míry, zlomy a výměry z makety.
import {
  buildSample,
  findSample,
  sequentialIds,
  solvedCeilings,
  type AtticPath,
  atticPath,
} from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { ceilingParams, showCeiling } from '../../session/ceiling-state.ts';
import { choosePreset, presetParams } from '../../session/ceiling-presets.ts';
import { newAttic, setNewAttic } from '../../session/ceiling-attic.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

const on = vi.hoisted(() => ({ attic: true }));
vi.mock('../../flags.ts', async (load) => ({
  ...(await load<object>()),
  flag: (name: string) => name !== 'podhledy-podkrovi' || on.attic,
}));
installDom();
const { CeilingPanel, ceilingPanel } = await import('./CeilingPanel.tsx');
const P = 'navrh-podhledy P10';

function open(sample: string, path?: AtticPath) {
  const s = new Session(buildSample(must(findSample(sample)), sequentialIds()));
  const list = solvedCeilings(s.model);
  const { id } = must(list.find((x) => !path || atticPath(s.model, x.ceiling.id) === path)).ceiling;
  showCeiling(s, id);
  const root = new El('div');
  const show = () => {
    const shown = ceilingPanel(s);
    act(() => render(shown && <CeilingPanel s={s} shown={shown} />, root as never));
  };
  const read = (n: El): string => n.data + n.childNodes.map(read).join('');
  show();
  return {
    ...{ s, id, show },
    ids: () => ids(root),
    path: () => atticPath(s.model, id),
    text: (id2: string) => read(byId(root, id2)),
    field: (id2: string) => byId(root, id2),
    value: (id2: string) => String((byId(root, id2) as unknown as { value: unknown }).value),
    click: (id2: string) => (act(() => fire(byId(root, id2), 'click')), show()),
  };
}

describe(`${P}: panel podkroví`, () => {
  it(`${P} / 8: tři obrázky, míry ze střechy, zlomy a výměry ve stejném pořadí jako maketa`, () => {
    const p = open('podhledy-podkrovi', 'collar');
    expect(p.text('infobox-title')).toBe('Podhled v podkroví');
    const order = [
      ...['ceiling-attic-rafters', 'ceiling-attic-collar', 'ceiling-attic-front', 'ceiling-attic-height'],
      ...['ceiling-attic-knee', 'ceiling-attic-slope', 'ceiling-joint-flat', 'ceiling-joint-knee'],
      ...['ceiling-type-PO1', 'ceiling-attic-sum-slope', 'ceiling-attic-sum-flat', 'ceiling-attic-sum-knee'],
      'ceiling-attic-sum-joints',
    ];
    expect(p.ids().filter((x) => order.includes(x))).toEqual(order);
    expect([p.value('ceiling-attic-knee'), p.value('ceiling-attic-slope')]).toEqual(['900', '40°']);
    expect(p.text('ceiling-attic-sum-joints')).toBe('16,00\u00a0m');
    expect(p.text('ceiling-attic-sum-slope')).toMatch(/^19,9\d\u00a0m²$/);
  });

  it(`${P} / 8: obrázek předstěnu postaví, druhý klik podhled narovná a Zpět ho vrátí`, () => {
    const p = open('podhledy-podkrovi', 'collar');
    p.click('ceiling-attic-front');
    expect(p.path()).toBe('front');
    expect(p.value('ceiling-attic-depth')).toBe('600');
    expect(p.ids()).toContain('ceiling-attic-sum-front');
    p.click('ceiling-attic-front');
    expect(p.path()).toBeNull();
    expect(p.ids()).toContain('ceiling-attic-collar');
    p.s.undo();
    p.show();
    expect(p.path()).toBe('front');
  });

  it(`${P} / 8: míru mimo meze pole nevezme a vrátí se na platnou, do meze ji zapíše`, () => {
    const p = open('podhledy-podkrovi', 'front');
    const type = (id: string, text: string) => {
      const input = p.field(id);
      Object.assign(input, { value: text });
      act(() => fire(input, 'blur'));
      p.show();
      return p.value(id);
    };
    const was = p.s.model;
    expect(type('ceiling-attic-depth', '900')).toBe('600');
    expect(type('ceiling-attic-height', '5000')).toBe('2500');
    expect(p.s.model).toBe(was);
    expect(type('ceiling-attic-depth', '450')).toBe('450');
    expect(type('ceiling-attic-height', '2400')).toBe('2400');
  });

  it(`${P} / 8: pod rovným stropem ani bez přepínače se podkroví nenabízí`, () => {
    expect(open('podhledy-kazety').ids()).not.toContain('ceiling-attic-collar');
    on.attic = false;
    const p = open('podhledy-podkrovi', 'collar');
    expect(p.ids()).not.toContain('ceiling-attic-collar');
    expect(p.ids()).toContain('ceiling-type-PO1');
    on.attic = true;
  });

  it(`${P} / 8: u nového podhledu platí obrázek jen v místnosti pod šikmou střechou`, () => {
    const attic = open('podhledy-podkrovi', 'collar');
    setNewAttic(attic.s, 'front');
    const room = must(Object.values(attic.s.model.rooms)[0]);
    expect(ceilingParams(attic.s, room.id)).toMatchObject({ attic: 'front' });
    expect(ceilingParams(attic.s, room.id)).not.toHaveProperty('drop');
    choosePreset(attic.s, { key: 'band' });
    expect(newAttic(attic.s)).toBeNull();
    setNewAttic(attic.s, 'collar');
    expect(presetParams(attic.s)).toEqual({});
    const flat = open('podhledy-kazety');
    setNewAttic(flat.s, 'front');
    const other = must(Object.values(flat.s.model.rooms)[0]);
    expect(ceilingParams(flat.s, other.id)).toHaveProperty('drop');
  });
});
