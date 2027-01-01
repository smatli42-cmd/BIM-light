// Nálezy z praxe 2027-01-01: přepínač sad ukazoval Studii, okno se kreslilo jako Projekt a po přepnutí tam a zpět se
// vrátily skryté prvky. Sada v liště = styl pracovního okna.
import { workingViewOf, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from './session.ts';
import { currentSet, switchSet } from './sets.ts';

const T = 'nálezy z praxe 2027-01-01 / přepínač sad';
const setup = () => {
  const s = new Session();
  const style = (name: string) => Object.values(s.model.display.styles).find((x) => x.name === name)!.id;
  const work = () => workingViewOf(s.model, s.storeyId)!;
  const layerId = Object.values(s.model.display.layers).find((l) => l.name === 'Nábytek')!.id;
  const hide = (viewId: Id) => s.run('view.setLayerState', { viewId, layerId, visible: false });
  const hidden = () => work().local.layerStates?.[layerId]?.visible === false;
  return { s, studie: style('Studie'), projekt: style('Projekt'), work, hide, hidden };
};

describe(T, () => {
  it(`${T}: styl okna změněný příkazem (AI) lišta hned ukáže a skryté se tam a zpět neztratí`, () => {
    const { s, studie, projekt, work, hide, hidden } = setup();
    switchSet(s, studie);
    s.run('view.setStyle', { viewId: work().id, styleId: projekt });
    expect(currentSet(s)).toBe(projekt);
    switchSet(s, studie);
    hide(work().id);
    switchSet(s, projekt);
    switchSet(s, studie);
    expect(work().styleId).toBe(studie);
    expect(hidden()).toBe(true);
  });

  it(`${T}: Uložit jako nový styl v pracovním okně – lišta ukáže nový styl`, () => {
    const { s, studie, work, hide } = setup();
    switchSet(s, studie);
    hide(work().id);
    s.run('style.saveFromView', { viewId: work().id, name: 'Moje' });
    expect(s.model.display.styles[currentSet(s)]?.name).toBe('Moje');
  });

  it(`${T}: Zpět po přepnutí sady nezruší skryté vrstvy ve starším kroku se stejnou sadou`, () => {
    const { s, studie, projekt, work, hide, hidden } = setup();
    switchSet(s, studie);
    hide(work().id);
    s.run('view.setStyle', { viewId: work().id, styleId: projekt });
    s.run('storey.create', { name: '9.NP', elevation: 30000, height: 3000 });
    switchSet(s, studie);
    expect(hidden()).toBe(true);
    s.undo();
    s.undo();
    expect(work().styleId).toBe(studie);
    expect(hidden()).toBe(true);
  });
});
