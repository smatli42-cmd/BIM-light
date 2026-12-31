// Nástroj Kóta v editorech nábytku: od prvního kliku jde kóta ke kurzoru i s číslem (pokyn uživatele 2026-12-31).
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { act } from 'preact/test-utils';
import { render } from 'preact';
import { expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { asmDimClick, toggleAsmDimTool } from '../../session/assembly-dim-tool.ts';
import { dimToolClick, dimToolPoints, toggleDimTool } from '../../session/cabinet-dim-tool.ts';
import { Session } from '../../session/session.ts';
import { fakeCtx } from '../../testing/fake-canvas.ts';
import { El, installDom } from '../../testing/tiny-dom.ts';
import { paintUserDims } from '../cabinet-editor/user-dim-overlay.ts';
import { UserDimLines } from './assembly-user-dims.tsx';

installDom();
const nodes = (n: El): El[] => [n, ...n.childNodes.flatMap(nodes)];
const textOf = (n: El) =>
  nodes(n)
    .map((x) => x.data)
    .join('');
const Z = 'zpetna-vazba 2026-12-31';
const s = new Session(buildSample(findSample('editor-sestavy') as Sample, sequentialIds()));

it(`${Z}: editor sestavy – po prvním bodu je vidět kóta ke kurzoru s číslem, neuloží se`, () => {
  const [a] = Object.values(s.model.furnitureAssemblies);
  if (!a) throw new Error('Sestava v ukázce chybí');
  const before = s.model;
  toggleAsmDimTool(s, a.id);
  asmDimClick(s, a.id, 'front', { x: 100, y: 50 });
  const root = new El('div');
  const hover = { at: { x: 840, y: 200 }, label: '' } as never;
  act(() =>
    render(
      <svg>
        <UserDimLines s={s} a={a} kind="front" at={{ k: 0.1, x: 0, y: 300 }} hover={hover} />
      </svg>,
      root as never,
    ),
  );
  expect(textOf(root)).toContain('740');
  expect(s.model).toBe(before);
});

it(`${Z}: editor skříně – po prvním bodu je vidět kóta ke kurzoru s číslem, neuloží se`, () => {
  const [c] = Object.values(s.model.cabinets ?? {});
  if (!c) throw new Error('Skříň v ukázce chybí');
  const before = s.model;
  toggleDimTool(s, c.id);
  dimToolClick(s, c.id, 'front', { x: 5000, y: 5000 }, 1);
  expect(dimToolPoints(c.id, 'front')).toHaveLength(1);
  const ctx = fakeCtx();
  const texts: string[] = [];
  ctx.fillText = (t: string) => void texts.push(t);
  paintUserDims(ctx, new Viewport(), s.model, c, 'front', { x: 5320, y: 5100 });
  expect(texts).toContain('320');
  expect(s.model).toBe(before);
});
