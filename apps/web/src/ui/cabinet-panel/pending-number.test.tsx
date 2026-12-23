// Rozepsané číslo patří přihrádce nebo dílci, u kterého se psalo (revize 2026-12-24 RN-40).
import { laidSpaces, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { pickBoard, pickSpaces } from '../../session/cabinet-board.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom } from '../../testing/tiny-dom.ts';

installDom();
const { CabinetPanel } = await import('../../ui/cabinet-panel/CabinetPanel.tsx');
const { setOpenGroup } = await import('../../ui/cabinet-panel/open-group.ts');

function setup() {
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
  s.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
  const root = new El('div');
  const draw = () =>
    act(() => {
      const c = s.model.cabinets[id];
      render(c ? <CabinetPanel s={s} c={c} /> : null, root as never);
    });
  const width = (i: number) => {
    const q = laidSpaces(s.model.cabinets[id] as never).spaces.find((x) => x.path[0] === i);
    return q ? q.rect.x1 - q.rect.x0 : 0;
  };
  return { s, id, root, draw, width };
}

it('STAV-nabytek (revize 2026-12-24): číslo rozepsané u přihrádky 1 se po kliknutí na přihrádku 2 zapíše do 1, ne do 2', () => {
  const { s, id, root, draw, width } = setup();
  setOpenGroup(s, s.model.cabinets[id] as never, 'vnitrek' as never);
  pickSpaces(s, id, [[0]]);
  draw();
  if (!ids(root).includes('space-size')) {
    const more = byId(root, 'cp-space-more');
    fire(more, 'click');
    for (const c of more.childNodes) fire(c, 'click');
    draw();
  }
  const field = byId(root, 'space-size');
  field.value = '300';
  fire(field, 'input');
  // Kresba: mousedown vybere druhou přihrádku a panel se překreslí, blur pole přijde až potom.
  pickSpaces(s, id, [[1]]);
  draw();
  if (root.contains(field)) fire(field, 'blur');
  expect(Math.round(width(1))).not.toBe(300);
  expect(Math.round(width(0))).toBe(300);
});

it('STAV-nabytek (revize 2026-12-24): tloušťka rozepsaná u jednoho boku se po výběru druhého nezapíše do druhého', () => {
  const { s, id, root, draw } = setup();
  const [a, b] = (s.model.cabinets[id]?.boards ?? []).filter(
    (x) => x.orientation === 'side' || /bok/i.test(x.name),
  );
  if (!a || !b) throw new Error('boky');
  pickBoard(s, id, a.id);
  draw();
  const field = byId(root, ids(root).find((x) => /thickness/.test(x)) as string);
  field.value = '25';
  fire(field, 'input');
  pickBoard(s, id, b.id);
  draw();
  if (root.contains(field)) fire(field, 'blur');
  const th = (x: string) => s.model.cabinets[id]?.boards.find((q) => q.id === x)?.thickness;
  expect([th(a.id), th(b.id)]).toEqual([25, 18]);
});
