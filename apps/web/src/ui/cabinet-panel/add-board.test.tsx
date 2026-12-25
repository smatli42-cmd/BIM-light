// Panel skříně, skupina Vnitřek: pevné desky vybrané přihrádky (připomínka uživatele 2026-12-25).
import type { Cabinet, Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { pickSpaces } from '../../session/cabinet-board.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom } from '../../testing/tiny-dom.ts';
import { leavesOf } from './summary.ts';

installDom();
const { CabinetPanel } = await import('./CabinetPanel.tsx');
const { setOpenGroup } = await import('./open-group.ts');

it('připomínka uživatele (skříně 2026-12-25): panel Vnitřek přidá příčku i pevnou polici do vybrané přihrádky a sloučí je', () => {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const size = { width: 1200, height: 2000, depth: 600 };
  const r = s.run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size });
  const id = (r.ok ? r.created[0] : '') as Id;
  const c = () => s.model.cabinets[id] as Cabinet;
  const root = new El('div');
  const draw = () => act(() => render(<CabinetPanel s={s} c={c()} />, root as never));
  const click = (testid: string) => {
    fire(byId(root, testid), 'click');
    draw();
  };
  const paths = () => leavesOf(c()).map((l) => l.path.join('.'));
  setOpenGroup(s, c(), 'vnitrek' as never);
  draw();
  expect(ids(root)).not.toContain('cp-join');
  click('cp-add-divider');
  expect(paths()).toEqual(['0', '1']);
  pickSpaces(s, id, [[1]]);
  s.run('cabinet.setSpace', { cabinetId: id, path: [1], shelves: 3 });
  draw();
  click('cp-add-fixed');
  expect(paths()).toEqual(['0', '1.0', '1.1']);
  expect(c().boards.filter((b) => b.role === 'shelfFixed').length).toBe(1);
  // Z nastavitelných polic se jedna stane pevnou, ostatní zůstanou.
  expect(c().boards.filter((b) => b.role === 'shelfAdjustable').length).toBe(2);
  click('cp-join');
  expect(paths()).toEqual(['0', '1']);
});
