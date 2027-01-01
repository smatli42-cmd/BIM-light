// Panel kaslíku s různou šířkou (docs/navrh-podkrovi-detaily.md 2): šířky po délce, zadané číslo udělá jednu.
import { buildSample, findSample, sequentialIds, solvedBox } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { SelectedBeamBoxesInfo } = await import('./BeamBoxInfo.tsx');

const read = (n: El): string => n.data + n.childNodes.map(read).join('');

it('navrh-podkrovi-detaily 2 / panel: pole je prázdné, pod ním obě šířky; zadané číslo je jedna šířka', () => {
  const s = new Session(buildSample(must(findSample('kaslik-sirka')), sequentialIds()));
  const id = must(Object.keys(s.model.beamBoxes)[0]);
  s.selection.only('beamBoxIds', [id]);
  const root = new El('div');
  const show = () => act(() => render(<SelectedBeamBoxesInfo s={s} />, root as never));
  show();
  const widths = must(solvedBox(s.model, id)).widths;
  expect(widths).toHaveLength(2);
  expect(byId(root, 'beambox-width').value ?? '').toBe('');
  expect(read(byId(root, 'beambox-widths'))).toContain(widths.map(Math.round).join(' / '));
  const field = byId(root, 'beambox-width');
  field.value = String(widths[1]);
  act(() => fire(field, 'input'));
  act(() => fire(field, 'blur'));
  show();
  expect(must(solvedBox(s.model, id)).widths).toEqual([widths[1]]);
  expect(ids(root)).not.toContain('beambox-widths');
});
