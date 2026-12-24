// Nástroj Kóta editoru sestavy skončí se zavřením editoru (revize 2026-12-24 RR-110), jako v editoru skříně.
import { buildSample, findSample, sequentialIds, type Id, type Sample } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import {
  asmDimClick,
  asmDimPoints,
  asmDimToolOn,
  resetAsmDimTool,
  toggleAsmDimTool,
} from '../../session/assembly-dim-tool.ts';
import { Session } from '../../session/session.ts';
import { El, installDom } from '../../testing/tiny-dom.ts';

installDom();
Object.assign(globalThis, {
  window: { addEventListener: () => undefined, removeEventListener: () => undefined },
});
const { useAssemblyKeys } = await import('./assembly-keys.ts');

const s = new Session(buildSample(findSample('editor-sestavy') as Sample, sequentialIds()));
const aId = Object.keys(s.model.furnitureAssemblies)[0] as Id;
/** Okno editoru sestavy bez kresby: klávesy a nástroje, které drží otevřené okno. */
function Editor({ id }: { id: Id }) {
  useAssemblyKeys(s, 0, id);
  return null;
}
const start = () => {
  toggleAsmDimTool(s, aId);
  asmDimClick(s, aId, 'front', { x: 0, y: 0 });
  expect([asmDimToolOn(aId), asmDimPoints(aId, 'front').length]).toEqual([true, 1]);
};

it('STAV-nabytek A5d (revize 2026-12-24 RR-110): po zavření editoru sestavy je nástroj Kóta vypnutý i s rozdělanou kótou', () => {
  const root = new El('div');
  act(() => render(<Editor id={aId} />, root as never));
  start();
  act(() => render(null, root as never));
  expect([asmDimToolOn(aId), asmDimPoints(aId, 'front').length]).toEqual([false, 0]);
});

it('STAV-nabytek A5d (revize 2026-12-24 RR-110): přepnutí okna na jinou sestavu nástroj vypne, zavření cizí ne', () => {
  const root = new El('div');
  act(() => render(<Editor id={aId} />, root as never));
  start();
  resetAsmDimTool('jina' as Id);
  expect(asmDimToolOn(aId)).toBe(true);
  act(() => render(<Editor id={'jina' as Id} />, root as never));
  expect(asmDimToolOn(aId)).toBe(false);
});
