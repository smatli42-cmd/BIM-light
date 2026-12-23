// Editor skříně: Delete při vybrané kótě a dílci, Upravit profil jako jeden krok, rozepsané číslo jiné šířky.
import { cabinetRails, editorAutoDims, laidSpaces, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { pickSpaces } from '../../session/cabinet-board.ts';
import { pickAutoDim } from '../../session/cabinet-auto-dims.ts';
import { Session } from '../../session/session.ts';
import { remove } from '../../ui/cabinet-editor/editor-actions.ts';
import type { Viewer } from '../../view3d/viewer.ts';
import { usePick3d } from '../../ui/cabinet-editor/editor-3d-pick.ts';
import { byId, El, fire, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { RailProfile } = await import('../../ui/cabinet-editor/RailProfile.tsx');
const { CabinetPanel } = await import('../../ui/cabinet-panel/CabinetPanel.tsx');
const { setOpenGroup } = await import('../../ui/cabinet-panel/open-group.ts');

function cab() {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 818,
    height: 2000,
    depth: 600,
  });
  const id = (r.ok ? r.created[0] : '') as Id;
  return { s, id, c: () => must(s.model.cabinets[id]) };
}

it('STAV-nabytek (revize 2026-12-24): Delete smaže dílec vybraný po kótě, ne dřív vybranou kótu', () => {
  const { s, id, c } = cab();
  s.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 1 });
  const b = must(c().boards.find((x) => x.role.startsWith('shelf')));
  pickAutoDim(s, id, must(editorAutoDims(s.model, c(), 'section')[0]).key);
  // Krátký klik ve velkém 3D na dílec (paprsek prohlížeče vrátí jeho id).
  const viewer = { pickAll: () => [b.id] } as unknown as Viewer;
  const Big3d = () => <div data-testid="big-3d" {...usePick3d(s, c(), viewer, true)} />;
  const root = new El('div');
  act(() => render(<Big3d />, root as never));
  const area = byId(root, 'big-3d');
  Object.assign(area, { getBoundingClientRect: () => ({ left: 0, top: 0 }) });
  const at = { button: 0, clientX: 5, clientY: 5, currentTarget: area };
  fire(area, 'pointerdown', at);
  fire(area, 'pointerup', at);
  remove(s, c());
  expect(c().boards.some((x) => x.id === b.id)).toBe(false);
});

it('STAV-nabytek (revize 2026-12-24): Upravit profil… u výchozí tyče je jeden krok Zpět', () => {
  const { s, id, c } = cab();
  s.run('cabinet.setRails', { cabinetId: id, path: [], rails: [{ kind: 'fixed' }] });
  const n = s.editor.history.length;
  const root = new El('div');
  const rail = must(cabinetRails(c())[0]);
  act(() => render(<RailProfile s={s} c={c()} r={rail} />, root as never));
  act(() => fire(byId(root, 'rail-profile-edit'), 'click'));
  expect(s.editor.history.length - n).toBe(1);
});

it('STAV-nabytek (revize 2026-12-24): číslo rozepsané u přihrádky 1 se nezapíše do přihrádky 2 ani při jiné šířce', () => {
  const { s, id, c } = cab();
  s.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
  s.run('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: 250 });
  setOpenGroup(s, c(), 'vnitrek');
  pickSpaces(s, id, [[0]]);
  const root = new El('div');
  const draw = () => render(<CabinetPanel s={s} c={c()} />, root as never);
  act(draw);
  act(() => fire(byId(root, 'cp-space-more'), 'click'));
  const f = byId(root, 'space-size');
  f.value = '300';
  fire(f, 'input');
  pickSpaces(s, id, [[1]]);
  draw(); // překreslení v mikroúloze; efekty Preactu běží až po snímku, blur přijde dřív
  if (root.contains(f)) fire(f, 'blur');
  const w = (i: number) => {
    const q = must(laidSpaces(c()).spaces.find((x) => x.path[0] === i));
    return Math.round(q.rect.x1 - q.rect.x0);
  };
  expect([w(0), w(1) === 300]).toEqual([300, false]);
});
