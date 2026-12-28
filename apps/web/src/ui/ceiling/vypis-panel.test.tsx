// Tlačítko Otevřít výpis (docs/STAV-podhledy.md, akceptační list P8): založí výpis pro rozpočet jednou a podruhé otevře týž.
import { buildSample, ceilingBudgetOf, findSample, sequentialIds, solvedCeilings } from '@bim-light/core';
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
const P = 'navrh-podhledy P8';

describe(`${P}: Otevřít výpis`, () => {
  it(`${P}: výpis vznikne jedním krokem, druhý klik otevře tentýž, bez přepínače tlačítko není`, () => {
    const s = new Session(buildSample(must(findSample('podhledy-zarizeni')), sequentialIds()));
    showCeiling(s, must(solvedCeilings(s.model)[0]).ceiling.id);
    const root = new El('div');
    const show = () => {
      const shown = ceilingPanel(s);
      act(() => render(shown && <CeilingPanel s={s} shown={shown} />, root as never));
    };
    show();
    const before = Object.keys(s.model.schedules).length;
    const click = () => act(() => fire(byId(root, 'ceiling-open-budget'), 'click'));
    click();
    const own = must(ceilingBudgetOf(s.model));
    expect(own).toMatchObject({ name: 'Výpis podhledů pro rozpočet', minOpeningArea: 2 });
    click();
    expect(Object.keys(s.model.schedules)).toHaveLength(before + 1);
    on.flag = false;
    show();
    expect(ids(root)).not.toContain('ceiling-open-budget');
    on.flag = true;
  });
});
