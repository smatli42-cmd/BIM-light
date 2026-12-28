// Shift a modré číslo v editoru skříně (pravidla-interakce / Výběr; pokyn 2026-12-28): se Shiftem nebo Ctrl se
// číslo přeskočí a do výběru se přidá část pod ním; bez klávesy číslo dál otevře zápis míry.
import { frontViewMap, laidSpaces, type Id } from '@bim-light/core';
import { expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { installDom } from '../../testing/tiny-dom.ts';
import type { DimLabel } from './front-overlay.ts';

installDom();
const { MenuPanel } = await import('../cabinet-menu/MenuPanel.tsx');
const { click } = await import('./editor-input.ts');
const T = 'pravidla-interakce / Výběr: Shift a modré číslo v editoru skříně';

function rig() {
  const { s, id, c } = menuRig(MenuPanel);
  const v = new Viewport();
  v.resize(800, 800);
  Object.assign(v, { s: 0.3, ox: 100, oy: 700 });
  const all = laidSpaces(c()).spaces;
  const [first, other] = [all[0]!, all.find((x) => x.path.join() === '1,1')!];
  const map = frontViewMap(s.model, c());
  const mid = v.toScreen(map((other.rect.x0 + other.rect.x1) / 2, (other.rect.z0 + other.rect.z1) / 2));
  const opened: DimLabel[] = [];
  const label = (q: { x: number; y: number }) =>
    ({
      dim: { value: 500, target: { kind: 'space', path: [1] } },
      ...q,
      hw: 15,
      hh: 9,
    }) as unknown as DimLabel;
  const press = (q: { x: number; y: number }, keys: object = {}) => {
    const ui = { labels: [label(q)], onDim: (l: DimLabel) => opened.push(l), cut: null, hover: null };
    const e = { button: 0, preventDefault: () => undefined, ...keys };
    click(s, id, 'front', v, q, e as never, ui as never);
  };
  pickSpaces(s, id as Id, [first.path as number[]]);
  return { id, first: first.path, other: other.path, mid, press, opened };
}

it(`${T}: Shift i Ctrl přidá přihrádku pod číslem`, () => {
  for (const keys of [{ shiftKey: true }, { ctrlKey: true }]) {
    const r = rig();
    r.press(r.mid, keys);
    expect(r.opened).toHaveLength(0);
    expect(pickedSpacesOf(r.id)).toEqual([r.first, r.other]);
  }
});

it(`${T}: bez klávesy, a kde pod číslem nic není, se číslo otevře`, () => {
  const r = rig();
  r.press(r.mid);
  r.press({ x: 5, y: 5 }, { shiftKey: true });
  expect(r.opened).toHaveLength(2);
  expect(pickedSpacesOf(r.id)).toEqual([r.first]);
});
