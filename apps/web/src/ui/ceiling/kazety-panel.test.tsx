// Rastr kazet v panelu a svítidlo na střed kazety (docs/STAV-podhledy.md, akceptační list P9 / 2 a 3).
import {
  buildSample,
  ceilingSummary,
  findSample,
  fixtures,
  sequentialIds,
  solvedCeilings,
} from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { showCeiling } from '../../session/ceiling-state.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

const on = vi.hoisted(() => ({ tiles: true }));
vi.mock('../../flags.ts', async (load) => ({
  ...(await load<object>()),
  flag: (name: string) => name !== 'podhledy-kazety' || on.tiles,
}));
installDom();
const { CeilingPanel, ceilingPanel } = await import('./CeilingPanel.tsx');
const P = 'navrh-podhledy P9';

function open(mark: string) {
  const s = new Session(buildSample(must(findSample('podhledy-kazety')), sequentialIds()));
  const own = () => must(solvedCeilings(s.model).find((x) => x.type.mark === mark));
  const { id, storeyId } = own().ceiling;
  showCeiling(s, id);
  const root = new El('div');
  const show = () => {
    const shown = ceilingPanel(s);
    act(() => render(shown && <CeilingPanel s={s} shown={shown} />, root as never));
  };
  const read = (n: El): string => n.data + n.childNodes.map(read).join('');
  show();
  return {
    ...{ s, storeyId, show },
    tiles: () => ceilingSummary(s.model, own()).levels[0]?.tiles,
    ids: () => ids(root),
    text: (id2: string) => read(byId(root, id2)),
    click: (id2: string) => (act(() => fire(byId(root, id2), 'click')), show()),
  };
}

describe(`${P}: rastr kazet v panelu`, () => {
  it(`${P} / 2: dva obrázky pod Skladbou přepnou počátek, počty jsou hned pod nimi a jedno Zpět je vrátí`, () => {
    const p = open('PO5');
    p.click('ceiling-tab-set');
    const list = p.ids();
    expect(list.indexOf('ceiling-grid-center')).toBeGreaterThan(list.indexOf('ceiling-type-PO7'));
    expect(p.text('ceiling-grid-counts')).toContain('celých 84, řezaných 24');
    p.click('ceiling-grid-corner');
    expect(p.tiles()).toMatchObject({ start: 'corner', whole: 96, cut: 12 });
    expect(p.text('ceiling-grid-counts')).toContain('řady 600 a 200 mm');
    p.s.undo();
    p.show();
    expect(p.tiles()?.start).toBe('center');
  });

  it(`${P} / 2: lamely rastr nemají a bez přepínače ho nemají ani kazety`, () => {
    const slats = open('PO7');
    slats.click('ceiling-tab-set');
    expect(slats.ids()).not.toContain('ceiling-grid-center');
    on.tiles = false;
    const p = open('PO5');
    p.click('ceiling-tab-set');
    expect(p.ids()).toContain('ceiling-type-PO5');
    expect(p.ids()).not.toContain('ceiling-grid-center');
    on.tiles = true;
  });

  it(`${P} / 3: tlačítko Na střed kazety posune volně položenou bodovku`, () => {
    const p = open('PO5');
    const at = { x: 1010, y: 2510 };
    const r = p.s.run('ceiling.addFixture', { storeyId: p.storeyId, kind: 'spot', point: at });
    const id = must(r.ok ? r.created[0] : undefined);
    p.s.selection.only('electroIds', [id]);
    p.show();
    p.click('ceiling-fixture-tile');
    const { x, y } = must(fixtures(p.s.model).find((q) => q.el.id === id)).at;
    expect([(x - 300) % 600, (y - 100) % 600].map(Math.round)).toEqual([0, 0]);
    expect(Math.hypot(x - at.x, y - at.y)).toBeLessThan(425);
  });
});
