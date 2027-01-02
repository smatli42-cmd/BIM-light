// Panel kaslíku se dvěma ručními šířkami (docs/STAV-kaslik.md, Dvě ruční šířky, body 2, 5 a 6).
import { buildSample, findSample, sequentialIds, solvedBox } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { SelectedBeamBoxesInfo } = await import('./BeamBoxInfo.tsx');

const read = (n: El): string => n.data + n.childNodes.map(read).join('');

function panel(key: string) {
  const s = new Session(buildSample(must(findSample(key)), sequentialIds()));
  const id = must(Object.keys(s.model.beamBoxes)[0]);
  s.selection.only('beamBoxIds', [id]);
  const root = new El('div');
  const show = () => act(() => render(<SelectedBeamBoxesInfo s={s} />, root as never));
  show();
  const type = (testid: string, v: number) => {
    const field = byId(root, testid);
    field.value = String(v);
    act(() => fire(field, 'input'));
    act(() => fire(field, 'blur'));
    show();
  };
  const click = (testid: string) => {
    act(() => fire(byId(root, testid), 'click'));
    show();
  };
  return { s, root, type, click, widths: () => must(solvedBox(s.model, id)).widths };
}

it('STAV-kaslik / dvě ruční šířky 6: pole u trámu a u oceli; přepsané se změní, druhé zůstane', () => {
  const { root, type, click, widths } = panel('kaslik-dve-sirky');
  expect(read(byId(root, 'beambox-parts'))).toMatch(/Šířka u trámu \(mm\).*Šířka u oceli \(mm\)/);
  expect(byId(root, 'beambox-width').value ?? '').toBe('');
  type('beambox-width-part-1', 450);
  expect(widths()).toEqual([256, 450]);
  click('beambox-width-part-0-auto');
  expect(widths()).toEqual([208, 450]);
  click('beambox-width-auto');
  expect(widths()).toEqual([208, 368]);
});

it('STAV-kaslik / dvě ruční šířky 5 a 6: kaslík s jednou šířkou pole částí nemá', () => {
  expect(ids(panel('kaslik').root)).not.toContain('beambox-parts');
  const { root, type, widths } = panel('kaslik-dve-sirky');
  type('beambox-width', 400);
  expect(widths()).toEqual([400]);
  expect(ids(root)).not.toContain('beambox-parts');
});
