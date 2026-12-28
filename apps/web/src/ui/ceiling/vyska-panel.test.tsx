// Výška podhledu pod vikýřem zadaná v panelu a kliknutím (nález ze skutečného projektu 28. 12. 2026): stejný výsledek jako
// příkaz. Rozměry jsou vymyšlené.
import { solvedCeilings } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { underDormer } from '../../../../../packages/core/src/ceiling/testing-dormer.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { CeilingPanel, ceilingPanel } = await import('./CeilingPanel.tsx');
const P = 'navrh-podhledy P1 / výška podle konstrukce';

it(`${P}: 3 020 zadané v panelu a kliknutí do místnosti pod vikýřem založí podhled jako příkaz`, () => {
  const t = underDormer();
  const { storeyId } = t.f;
  const [roomId = ''] = t.f.run('room.create', { storeyId, point: { x: 7000, y: 4000 } });
  const s = new Session(t.f.model);
  const plan = attachPlan(s);
  s.setTool('ceiling');
  const root = new El('div');
  const show = () => act(() => render(<CeilingPanel s={s} shown={must(ceilingPanel(s))} />, root as never));
  show();
  const type = (id: string, v: string) => {
    const field = byId(root, id) as El & { value: string };
    field.value = v;
    act(() => {
      fire(field, 'input');
      fire(field, 'change');
      fire(field, 'blur');
    });
    show();
  };
  type('ceiling-clear', '3020');
  expect(ids(root)).not.toContain('ceiling-drop');
  const p = s.viewport.toScreen({ x: 7000, y: 4000 });
  plan.controller.move(at(p.x, p.y));
  plan.controller.down(at(p.x, p.y));
  plan.controller.up(at(p.x, p.y));
  const [made] = solvedCeilings(s.model);
  expect(made?.ceiling).toMatchObject({ height: { from: 'floor', value: 3020 }, outline: { roomId } });
  t.f.run('ceiling.create', { roomId, clearHeight: 3020 });
  const [same] = solvedCeilings(t.f.model);
  expect(made?.regions.map((r) => r.polygons)).toEqual(same?.regions.map((r) => r.polygons));
});
