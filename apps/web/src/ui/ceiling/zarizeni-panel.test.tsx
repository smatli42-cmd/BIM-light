// Panel zařízení v podhledu (docs/STAV-podhledy.md, akceptační list P7): řada na přesné míry, stránka kusu a převzetí z elektra.
import { buildSample, findSample, fixtureOf, sequentialIds, solvedCeilings } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { showCeiling } from '../../session/ceiling-state.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

const on = vi.hoisted(() => ({ flag: true }));
vi.mock('../../flags.ts', async (load) => ({ ...(await load<object>()), flag: () => on.flag }));
installDom();
const { CeilingPanel, ceilingPanel } = await import('./CeilingPanel.tsx');
const P = 'navrh-podhledy P7';

function open(sample: string) {
  const s = new Session(buildSample(must(findSample(sample)), sequentialIds()));
  showCeiling(s, must(solvedCeilings(s.model)[0]).ceiling.id);
  const root = new El('div');
  const show = () => {
    const shown = ceilingPanel(s);
    act(() => render(shown && <CeilingPanel s={s} shown={shown} />, root as never));
  };
  const read = (n: El): string => n.data + n.childNodes.map(read).join('');
  show();
  return {
    ...{ s, show },
    ids: () => ids(root),
    text: (id: string) => read(byId(root, id)),
    click: (id: string) => (act(() => fire(byId(root, id), 'click')), show()),
  };
}

describe(`${P}: panel zařízení`, () => {
  it(`${P}: sedm dlaždic je na kartě Přidat, bez přepínače žádná`, () => {
    const p = open('podhledy-bodovky');
    p.click('ceiling-tab-add');
    for (const k of ['spot', 'row', 'linear', 'pendant', 'vent', 'access', 'smoke'])
      expect(p.ids()).toContain(`ceiling-add-${k}`);
    expect(p.ids()).not.toContain('ceiling-adopt');
    on.flag = false;
    p.show();
    expect(p.ids()).not.toContain('ceiling-add-spot');
    on.flag = true;
  });

  it(`${P}: vybraná řada má obrázek s mírami a křížek vrátí podhled`, () => {
    const p = open('podhledy-bodovky');
    const { storeyId } = must(solvedCeilings(p.s.model)[0]).ceiling;
    const r = p.s.run('ceiling.arrayFixtures', { storeyId, point: { x: 800, y: 2500 } });
    p.s.selection.only('electroIds', r.ok ? r.created : []);
    p.show();
    expect(p.text('infobox-title')).toBe('Bodovka, 4 ks');
    expect(p.text('ceiling-row').replace(/\s/g, ' ')).toMatch(/625.*1 250/);
    p.click('ceiling-fixture-close');
    expect(p.text('infobox-title')).toBe('Podhled');
  });

  it(`${P}: kus ukáže výšku, vybere celou řadu a koš ho smaže`, () => {
    const p = open('podhledy-zarizeni');
    const all = Object.values(p.s.model.electroElements);
    const pendant = must(all.find((e) => fixtureOf(p.s.model, e)?.type.name === 'Svítidlo závěsné'));
    p.s.selection.only('electroIds', [pendant.id]);
    p.show();
    expect(p.text('ceiling-fixture-clear').replace(/\s/g, ' ')).toContain('1 500 mm');
    p.click('ceiling-fixture-row');
    expect(p.s.selection.of('electroIds')).toHaveLength(2);
    p.click('ceiling-fixture-delete');
    expect(Object.values(p.s.model.electroElements)).toHaveLength(all.length - 2);
    expect(p.text('infobox-title')).toBe('Podhled');
  });
});
